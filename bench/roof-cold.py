"""Measure L000001 cold starts through the complete rendered view on SwiftShader.

pip install playwright Pillow
python bench/roof-cold.py 'http://localhost:8080/index.html?landscape=L000001' \
    --count 3 --output /tmp/roof.json --screenshot /tmp/roof.png
Use --host with the site root URL to test createLandscape after prepareRoof.
Add --baseline and append &classic to the direct URL for older builds without city:full-frame. Run the two builds
sequentially on the same machine. Static supersampling after startup is excluded.
"""
import argparse
import io
import json
from pathlib import Path
import shutil
import statistics
import sys
from urllib.parse import urljoin

from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright

SIZE = (2560, 1440)
FLAGS = [
    "--enable-unsafe-webgpu", "--enable-unsafe-swiftshader", "--enable-features=Vulkan",
    "--use-angle=swiftshader", "--use-vulkan=swiftshader", "--use-webgpu-adapter=swiftshader",
    "--disable-gpu-watchdog", "--disable-gpu-shader-disk-cache",
]
# Inspect the adapter the viewer actually opens, without requesting a second one.
OBSERVE = """(() => {
  if (!navigator.gpu) throw Error('WebGPU unavailable. Use localhost or HTTPS.')
  const request = GPUAdapter.prototype.requestDevice
  GPUAdapter.prototype.requestDevice = function(...args) {
    const {vendor, architecture, description, isFallbackAdapter} = this.info
    window.benchGPU = {vendor, architecture, description, isFallbackAdapter}
    return request.apply(this, args)
  }
})()"""
# Previous builds marked pack0 as first-frame and only signalled pack1's CPU
# completion. Use the viewer's own next GPU fence, without adding a GPU wait.
BASELINE = """(() => {
  const done = GPUQueue.prototype.onSubmittedWorkDone
  let pending = false
  GPUQueue.prototype.onSubmittedWorkDone = function(...args) {
    const p = done.apply(this, args)
    if (!pending && document.querySelector('canvas[data-refined=true]')) {
      pending = true
      p.then(() => performance.mark('city:baseline-full'))
    }
    return p
  }
})()"""
READ = """() => {
  const canvas = document.querySelector('body > canvas:not(#preview)')
  const marks = {}
  for (const m of performance.getEntriesByType('mark'))
    if (m.name.startsWith('city:')) marks[m.name.slice(5)] ??= m.startTime
  const resources = [...performance.getEntriesByType('navigation'), ...performance.getEntriesByType('resource')]
    .filter(e => e.name.startsWith('http'))
    .map(e => ({url:e.name, bytes:e.transferSize, endMs:e.responseEnd}))
  return {marks, resources, gpu:window.benchGPU, site:cityLandscape.site.id,
          view:cityLandscape.view, size:[canvas.width,canvas.height],
          previewVisible:!!document.getElementById('preview'),
          renderer:document.getElementById('info').textContent}
}"""


def image_detail(raw):
    """Count horizontal contrast in the landscape outline strip. A sky gradient is insufficient."""
    image = Image.open(io.BytesIO(raw)).convert("L")
    w, h = image.size
    band = image.crop((0, h // 3, w, 3 * h // 4))
    contrast = ImageChops.difference(band, ImageChops.offset(band, 1, 0))
    return sum(contrast.histogram()[16:]) / (band.width * band.height)


# Only the empty planetarium shell is synthetic. The host library, frame and
# both scene packs come from the tested HTTP origin, without caching.
HOST = """async () => {
  const {prepareRoof,createLandscape} = await import('./landscape-host.js')
  const device = await (await navigator.gpu.requestAdapter()).requestDevice()
  device.onuncapturederror = e => console.error(e.error.message)
  const before = performance.now()
  await prepareRoof(device)
  const start = performance.now()
  let mask
  const scene = await createLandscape({device, site:'L000001', container:document.body,
    onFrame:() => { mask ??= performance.now() }})
  const end = performance.now()
  const resources = performance.getEntriesByType('resource')
    .filter(e=>e.name.includes('/asset/'))
    .map(e=>({url:e.name,bytes:e.transferSize,endMs:e.responseEnd-start}))
  if (performance.getEntriesByType('resource').some(e=>e.name.includes('/asset/') && e.startTime<start))
    throw Error('Scene loaded during shared preparation')
  return {preparationMs:start-before, landingMs:end-start, maskMs:mask-start, resources,
          gpu:window.benchGPU}
}"""


def trial(browser, url, baseline, screenshot, host=False):
    context = browser.new_context(viewport=dict(zip(("width", "height"), SIZE)),
                                  device_scale_factor=1, service_workers="block")
    page = context.new_page()
    errors, cached = [], []
    cdp = context.new_cdp_session(page)
    cdp.send("Network.enable")
    cdp.send("Network.clearBrowserCache")
    cdp.send("Network.setCacheDisabled", {"cacheDisabled": True})

    def response(event):
        r = event["response"]
        if r["url"].startswith("http"):
            if r.get("fromDiskCache") or r.get("fromServiceWorker") or r["status"] == 304:
                cached.append(r["url"])
            # Local checkout uses index.html after a HEAD probe of the static route.
            if host and r["status"] == 404 and r["url"].endswith("/landscape/L000001/"):
                return
            if r["status"] >= 400:
                errors.append(f'{r["status"]} {r["url"]}')

    cdp.on("Network.responseReceived", response)
    page.on("pageerror", lambda error: errors.append(str(error)))
    def console(msg):
        if msg.type == "error" and not (host and msg.text.startswith("Failed to load resource:")):
            errors.append(msg.text)

    page.on("console", console)
    end = "baseline-full" if baseline else "full-frame"
    page.add_init_script(OBSERVE + (";\n" + BASELINE if baseline else ""))
    if host:
        shell = urljoin(url, "roof-test.html")
        page.route(shell, lambda r: r.fulfill(content_type="text/html",
                   body='<!doctype html><link rel="icon" href="data:,"><body style="margin:0">'))
        page.goto(shell)
        timing = page.evaluate(HOST)
        subject = page.frames[1]
    else:
        page.goto(url, wait_until="commit", timeout=90000)
        subject = page
    try:
        subject.wait_for_function("tag => performance.getEntriesByName(tag, 'mark').length",
                               arg="city:" + end, polling=100, timeout=220000)
    except Exception:
        print("Startup failed:", errors, page.evaluate("performance.getEntriesByType('mark')"),
              file=sys.stderr)
        raise
    data = subject.evaluate(READ)
    if host:
        data["resources"] += timing.pop("resources")
        data.update(timing)
    for pack in ("pack0.bin.gz", "pack1.bin.gz"):
        if not any(pack in e["url"] for e in data["resources"]):
            errors.append("Missing full-sphere transfer: " + pack)
    # Take the screenshot only after the timed work. Exclude the UI so labels
    # cannot make a blank canvas pass the image check.
    png = page.screenshot(type="png", timeout=90000, style="""
        body > :not(canvas):not(:has(iframe)), #preview { visibility: hidden !important }
    """)
    if screenshot:
        screenshot.write_bytes(png)
    detail = image_detail(png)
    entries = data["resources"]
    cached.extend(e["url"] for e in entries if not e["bytes"])
    gpu = data.get("gpu", {})
    if "swiftshader" not in str(gpu).lower() or "WebGPU" not in data["renderer"]:
        errors.append("Expected WebGPU on SwiftShader")
    if data["site"] != "L000001" or tuple(data["size"]) != SIZE:
        errors.append("Unexpected site or canvas size")
    if data["previewVisible"] or detail < 0.001:
        errors.append("Preview still present or missing landscape outline detail")
    if cached or not entries:
        errors.append("Missing network transfers or a cached response")
    times = data["marks"]
    elapsed = timing["landingMs"] if host else times[end]
    mask = timing["maskMs"] if host else times.get("preview")
    return dict(data, browser=browser.version, navigationMs=times[end], fullMs=elapsed,
                maskToFullMs=elapsed - mask if mask is not None else None,
                bytes=sum(e["bytes"] for e in entries), cached=cached, errors=errors,
                detail=detail)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("url", help="Direct URL of the L000001 landscape")
    parser.add_argument("--count", type=int, default=3)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--baseline", action="store_true")
    mode.add_argument("--host", action="store_true", help="Measure from site selection, URL is the site root")
    parser.add_argument("--chromium", default=shutil.which("chromium"))
    parser.add_argument("--output", type=Path)
    parser.add_argument("--screenshot", type=Path, help="Save first run as PNG without HUD")
    args = parser.parse_args()
    if args.count < 1:
        parser.error("--count must be positive")
    runs = []
    with sync_playwright() as pw:
        for i in range(args.count):
            browser = pw.chromium.launch(executable_path=args.chromium, args=FLAGS)
            try:
                row = trial(browser, args.url, args.baseline, args.screenshot if not i else None, args.host)
                runs.append(row)
                print(i + 1, row["fullMs"], row["marks"], row["errors"], file=sys.stderr, flush=True)
            finally:
                browser.close()
    valid = not any(row["errors"] for row in runs)
    median = {key: statistics.median(row[key] for row in runs)
              for key in ("fullMs", "preparationMs", "maskToFullMs", "bytes")
              if valid and all(row.get(key) is not None for row in runs)}
    report = json.dumps(dict(url=args.url, baseline=args.baseline, host=args.host, valid=valid, median=median,
                             under5s=valid and all(r["fullMs"] <= 5000 for r in runs), runs=runs), ensure_ascii=False, indent=2)
    if args.output:
        args.output.write_text(report + "\n", encoding="utf-8")
    else:
        print(report)
    return 0 if valid else 1


if __name__ == "__main__":
    sys.exit(main())
