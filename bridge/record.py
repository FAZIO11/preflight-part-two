"""Capture only the simulator's v1 process image. Adapted from the team's sim_live.py."""
import csv
import http.client
import ipaddress
import json
import math
import os
from pathlib import Path
import ssl
import struct
import sys
import time

ROOT = Path(__file__).resolve().parent
HEADER = ["t", "A1", "A2", "A3", "A4", "A5", "A6"]


def read_slot(read, length):
    # Validate v1 header and mapping bounds before reading a slot.
    if length < 136 or struct.unpack("<IH", read(0, 6)) != (0x4950534B, 1):
        raise ValueError("Unsupported simulator process image version.")
    if struct.unpack("<I", read(64, 4))[0] != 1:
        raise ValueError("Simulator image closed.")
    start, stride, count = struct.unpack("<III", read(88, 12))
    if not count or stride < 144 or start < 136 or start + count * stride > length:
        raise ValueError("Invalid simulator buffer.")
    n = struct.unpack("<Q", read(128, 8))[0]
    if not n:
        return None
    offset = start + (n % count) * stride
    block = read(offset, 144)
    if (struct.unpack_from("<Q", block)[0] != n * 2 or
            struct.unpack("<Q", read(offset, 8))[0] != n * 2):
        return None  # Concurrent update. Retry at the next poll.
    state = struct.unpack_from("<I", block, 48)[0]
    if not struct.unpack_from("<Q", block, 56)[0] & 1:
        return None
    t = struct.unpack_from("<d", block, 72)[0]
    axes = struct.unpack_from("<6d", block, 96)
    if not (math.isfinite(t) and t >= 0 and all(math.isfinite(x) and abs(x) <= 3600 for x in axes)):
        raise ValueError("Invalid simulator sample.")
    return n, state, (t,) + axes


class Image:
    def __init__(self, config):
        import ctypes as c
        from ctypes import wintypes as w
        k = c.WinDLL("kernel32", use_last_error=True)
        k.OpenFileMappingW.argtypes = [w.DWORD, w.BOOL, w.LPCWSTR]
        k.OpenFileMappingW.restype = w.HANDLE
        k.CloseHandle.argtypes = [w.HANDLE]
        k.MapViewOfFile.argtypes = [w.HANDLE, w.DWORD, w.DWORD, w.DWORD, c.c_size_t]
        k.MapViewOfFile.restype = c.c_void_p
        k.UnmapViewOfFile.argtypes = [c.c_void_p]
        self.length = int(config["sharedMemorySize"])
        if not 136 <= self.length <= 512 * 1024 * 1024:
            raise ValueError("Unexpected image size.")
        # FILE_MAP_READ only. No shared memory creation, controller or motion API.
        handle = k.OpenFileMappingW(4, False, config["sharedMemoryName"])
        if not handle:
            raise c.WinError(c.get_last_error())
        try:
            self.ptr = k.MapViewOfFile(handle, 4, 0, 0, self.length)
            if not self.ptr:
                raise c.WinError(c.get_last_error())
        finally:
            k.CloseHandle(handle)
        self.api, self.kernel = c, k

    def read(self, offset, size):
        if not self.ptr or offset < 0 or offset + size > self.length:
            raise ValueError("Outside simulator image.")
        return self.api.string_at(self.ptr + offset, size)

    def close(self):
        if self.ptr:
            self.kernel.UnmapViewOfFile(self.ptr)
            self.ptr = None


def record():
    if os.name != 'nt':
        raise RuntimeError("Live simulator capture requires Windows. Try --sample for a saved run.")
    import msvcrt
    directory = Path(os.environ["LOCALAPPDATA"]) / "KUKA" / "iiQWorks.Sim" / "ProcessImage"
    active = {}
    for file in directory.glob("*/*.json"):
        if file.name in ("session.json", "segments.json"):
            continue
        image = None
        try:
            cfg = json.loads(file.read_text(encoding="utf-8-sig"))
            image = Image(cfg)
            read_slot(image.read, image.length)
            active[cfg["sharedMemoryName"]] = cfg
        except (OSError, KeyError, TypeError, ValueError):
            continue
        finally:
            if image:
                image.close()
    if len(active) != 1:
        raise RuntimeError("Expected one active v1 simulated robot. Check Shared process image and close extra cells.")
    cfg = next(iter(active.values()))
    print("Simulator:", cfg.get("robotName", "Unknown"))
    print("Start the run in iiQWorks.Sim only. Press ENTER here when the simulation finishes.")
    rows, last = [], None
    image = Image(cfg)
    try:
        deadline = time.monotonic() + 300
        while time.monotonic() < deadline:
            if msvcrt.kbhit() and msvcrt.getwch() in ("\r", "\n"):
                break
            sample = read_slot(image.read, image.length)
            if sample and sample[0] != last:
                last, state, row = sample
                if rows and state == 0:
                    if row[0] > rows[-1][0]:
                        rows.append(row)
                    break
                if state == 1:
                    if rows and row[0] < rows[-1][0]:
                        raise ValueError("Time reset. Capture one run at a time.")
                    if not rows or row[0] > rows[-1][0]:
                        rows.append(row)
                        if len(rows) % 50 == 1:
                            print(f"Captured {len(rows)} poses at t={row[0]:.3f}s")
                    if len(rows) >= 5000:
                        raise ValueError("Capture too long. Use a shorter program.")
            time.sleep(0.004)
        else:
            raise TimeoutError("Capture timed out. Try again.")
    finally:
        image.close()
    if len(rows) < 2 or not any(r[1:] != rows[0][1:] for r in rows):
        raise ValueError("No motion recorded. Launch Record.cmd before clicking Play in the simulator.")
    target = ROOT / time.strftime("Preflight-%Y%m%d-%H%M%S.csv")
    with target.open("x", encoding="ascii", newline="") as out:
        writer = csv.writer(out)
        writer.writerow(HEADER)
        writer.writerows(rows)
    return target


def send(file, pair):
    # Only this one CSV is sent. Validate the private session certificate and IP.
    host = ipaddress.IPv4Address(pair["host"])
    if not host.is_private or host.is_unspecified:
        raise ValueError("Expected a local receiver.")
    context = ssl.SSLContext(ssl.PROTOCOL_TLS_CLIENT)
    context.load_verify_locations(cadata=pair["certificate"])
    conn = http.client.HTTPSConnection(str(host), pair["port"], timeout=10, context=context)
    try:
        conn.request("POST", "/capture", file.read_bytes(),
                     {"Authorization": "Bearer " + pair["token"], "Content-Type": "text/csv",
                      "X-Sample": "1" if file.name == "kuka_main_run.csv" else "0"})
        response = conn.getresponse()
        if response.status != 201:
            raise RuntimeError("Receiver declined the capture. Check CSV format and pair again.")
        print("Received by Preflight. Review the simulation on the Mac.")
    finally:
        conn.close()


if __name__ == "__main__":
    try:
        sample = sys.argv[1:] == ["--sample"]
        if sample:
            print("TEST TRANSFER ONLY. Using the saved sample, no live simulator.")
        file = ROOT / "kuka_main_run.csv" if sample else record()
        print("Local CSV:", file)
        pairing = ROOT / "pair.json"
        if pairing.is_file():
            send(file, json.loads(pairing.read_text(encoding="utf-8")))
        else:
            print("Open this file in Preflight > KUKA run > Open CSV.")
    except Exception as exc:
        print("Stopped:", exc)
        print("If a CSV was saved, use Open CSV on the Mac.")
        sys.exit(1)
