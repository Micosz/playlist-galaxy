"""Galactic inclination and a continuous, reversible map boundary on mouse and touch."""
import argparse
import hashlib

from playwright.sync_api import expect, sync_playwright

from galaxy import AUDIO_PROBE, static_server
from thumb_navigation import choose, phone, settled, slide, tap


MILKY = '[data-id="milky-way"]'
DISC = "#galaxy-disc"


def fingerprint(canvas):
    image = canvas.evaluate("canvas => canvas.toDataURL()")
    return hashlib.sha256(image.encode()).digest()


def bounds(canvas):
    r = canvas.bounding_box()
    return (r["x"] + r["width"] / 2, r["y"] + r["height"] / 2, r["width"])


def same_frame(a, b, tolerance=1):
    assert max(abs(x-y) for x, y in zip(a,b)) < tolerance, (a, b)


def orbit(browser, url):
    ctx = browser.new_context(viewport={"width":1280,"height":800})
    ctx.add_init_script(AUDIO_PROBE)
    # Count only the live map's render pass to detect an animation left running.
    ctx.add_init_script("""window.mapFrames=0;
      const clear=CanvasRenderingContext2D.prototype.clearRect;
      CanvasRenderingContext2D.prototype.clearRect=function(...args){
        if(this.canvas.id==='orbits')mapFrames++;
        return clear.apply(this,args);
      };""")
    p = ctx.new_page()
    p.goto(url)
    art = p.locator(MILKY+" canvas")
    expect(art).to_be_visible()
    settled(p)
    front = fingerprint(art)
    r = p.locator("#map-field").bounding_box()
    x, y = r["x"]+r["width"]*.5, r["y"]+r["height"]*.45
    p.mouse.move(x,y)
    p.mouse.down()
    p.mouse.move(x+r["width"]*.14,y-r["height"]*.10,steps=12)
    p.mouse.up()
    p.wait_for_timeout(900)
    assert fingerprint(art) != front, "Orbit must change the inclination of the galaxy itself"
    p.locator("#camera-home").click()
    p.wait_for_timeout(1150)
    assert fingerprint(art) == front, "Reset should restore the original seeded galaxy"
    frames = p.evaluate("mapFrames")
    p.wait_for_timeout(350)
    assert frames > 0 and p.evaluate("mapFrames") == frames
    print(f"Desktop: galaxy changed on drag, restored the same face on reset and stayed idle ({frames} draws).")
    ctx.close()


def boundary(browser, url, width, height):
    ctx = phone(browser,width,height)
    p = ctx.new_page()
    cdp = ctx.new_cdp_session(p)
    p.goto(url)
    art = p.locator(MILKY+" canvas")
    expect(art).to_be_visible()
    settled(p)
    history = p.evaluate("history.length")
    origin = bounds(art)
    choose(p,MILKY,"ทางช้างเผือก")
    disc = p.locator(DISC)
    expect(disc).to_be_visible()
    same_frame(origin,bounds(disc))
    slide(p,cdp,0,34)
    first = bounds(disc)
    slide(p,cdp,34,73)
    closer = bounds(disc)
    assert origin[2] < first[2] < closer[2]
    p.wait_for_timeout(350)
    same_frame(closer,bounds(disc))
    slide(p,cdp,73,34)
    same_frame(first,bounds(disc))
    tap(p,"#thumb-cancel")
    same_frame(origin,bounds(art))
    assert p.evaluate("history.length") == history and not p.url.endswith("#map=milky-way")
    tap(p,MILKY)
    settled(p)
    assert p.url.endswith("#map=milky-way")
    expect(p.locator('[data-id="solar-system"]')).to_be_visible()
    assert bounds(disc)[2] > closer[2] and p.evaluate("testAudio.length") == 0
    p.go_back()
    expect(art).to_be_visible()
    settled(p)
    same_frame(origin,bounds(art))
    print(f"{width}×{height}: native touch held and reversed the same galaxy; "
          f"{origin[2]:.1f} → {first[2]:.1f} → {closer[2]:.1f} px; Cancel and Back restored it; no audio.")
    ctx.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--chromium", required=True, help="Chromium executable")
    parser.add_argument("--url", help="Optional extracted offline file URL")
    args = parser.parse_args()
    with static_server() as local, sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=args.chromium,args=["--disable-webgl"])
        try:
            url = args.url or local
            orbit(browser,url)
            for width,height in [(320,568),(390,844)]:
                boundary(browser,url,width,height)
        finally:
            browser.close()
