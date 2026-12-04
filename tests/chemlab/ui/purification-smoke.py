"""Exercise the local purification UI against a disposable pilot."""

import base64
import json
import os
import sys

from playwright.sync_api import sync_playwright, expect

base = sys.argv[1].rstrip("/")
with sync_playwright() as pw:
    chrome = pw.chromium.launch(executable_path=os.getenv("CHROMIUM") or None)
    page = chrome.new_page(accept_downloads=True)
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.goto(base + "/ui/")
    page.get_by_role("link", name="Purification", exact=False).click()
    expect(page.get_by_role("heading", name="Purification", exact=True)).to_be_visible()
    page.locator("#reaction").fill(
        '<?xml version="1.0"?><!DOCTYPE CDXML SYSTEM "http://example.invalid/dtd">'
        '<CDXML><page><scheme><step ReactionStepReactants="1 2" '
        'ReactionStepProducts="3"/></scheme></page></CDXML>'
    )
    page.get_by_role("button", name="Lire la réaction").click()
    expect(page.locator("#import-status")).to_contain_text("2 entrée(s), 1 produit(s)")
    page.locator("#target").fill("Produit")
    page.locator("#competitors").fill("Inconnue 1")
    page.locator("#eluent").fill("Éluant A")
    synthetic_png = page.evaluate("""() => {
        const c=document.createElement('canvas'); c.width=300; c.height=300;
        const g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,300,300);
        return c.toDataURL('image/png').split(',')[1];
    }""")
    page.locator("#image").set_input_files(
        dict(
            name="plaque-fictive.png",
            mimeType="image/png",
            buffer=base64.b64decode(synthetic_png),
        )
    )
    canvas = page.locator("#plate")
    expect(canvas).to_be_visible()
    for point in [dict(x=40, y=250), dict(x=40, y=50), dict(x=40, y=246)]:
        canvas.click(position=point)
    expect(page.locator("#rf-0")).to_have_value("0.02")
    page.locator("#rf-1").fill("0.42")
    page.get_by_role("button", name="Ajouter cette CCM").click()
    page.locator("#eluent").fill("Éluant B")
    page.locator("#rf-0").fill("0.3")
    page.get_by_role("button", name="Ajouter cette CCM").click()
    expect(page.locator("#plan")).to_contain_text("Essai par paliers : Éluant A")
    with page.expect_download() as downloaded:
        page.get_by_role("button", name="Exporter le dossier JSON").click()
    payload = json.loads(downloaded.value.path().read_text(encoding="utf-8"))
    assert payload["schema"] == "chemlab.purification/v1"
    assert payload["reaction"]["steps"] == [dict(reactants=2, products=1)]
    assert payload["plates"][0]["measurements"]["Produit"]["source"] == "photo"
    assert payload["result"]["candidates"][0]["kind"] == "wash-release"
    assert not errors, errors
    chrome.close()
print("Parcours Chromium réussi : réaction, photo, Rf, paliers, export JSON.")
