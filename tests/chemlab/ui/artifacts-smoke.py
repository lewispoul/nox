"""Optional real-browser smoke test for a separately running disposable pilot.

Run: python tests/chemlab/ui/artifacts-smoke.py URL TOKEN
Requires Playwright and Chromium. The test creates two fictitious experiments.
"""

import hashlib
import os
import sys

from playwright.sync_api import expect, sync_playwright


def main():
    url, token = sys.argv[1:]
    suffix = os.urandom(5).hex()
    project = "smoke-" + suffix
    experiment = "E1-" + suffix
    other = "E2-" + suffix
    name = "résultat-échantillon.csv"
    data = b"signal,intensite\n10,42\n"
    escaped = []
    errors = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(
            executable_path=os.environ.get("NOX_CHROMIUM") or None
        )
        page = browser.new_page(accept_downloads=True)
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(url.rstrip("/") + "/ui/")
        page.locator("#token").fill(token)
        page.locator("#connect").click()
        expect(page.locator("#connection-status")).to_contain_text("Connecté")

        client = page.request
        headers = {"Authorization": "Bearer " + token}
        assert client.post(
            url + "/projects", headers=headers, data={"id": project, "name": "Test UI"}
        ).ok
        for identifier in (experiment, other):
            assert client.post(
                url + "/experiments",
                headers=headers,
                data={"id": identifier, "project_id": project, "name": identifier},
            ).ok
        page.reload()
        page.locator("#token").fill(token)
        page.locator("#connect").click()
        page.locator("#project-select").select_option(project)
        page.locator("#experiment-select").select_option(experiment)
        expect(page.locator("#artifact-list-status")).to_have_text(
            "Aucun fichier joint."
        )

        def lose_first_confirmation(route):
            if route.request.method != "POST":
                route.continue_()
                return
            escaped.append(route.request.url)
            if len(escaped) == 1:
                assert route.fetch().status == 201
                route.abort()
            else:
                route.continue_()

        page.route(
            "**/experiments/" + experiment + "/artifacts/*", lose_first_confirmation
        )
        page.locator("#artifact-file").set_input_files(
            {"name": name, "mimeType": "text/csv", "buffer": data}
        )
        page.locator("#save-artifact").click()
        expect(page.locator("#save-artifact")).to_have_text("Réessayer le même fichier")
        page.locator("#save-artifact").click()
        expect(page.locator("#artifact-upload-status")).to_contain_text(
            "Fichier joint : " + name
        )
        expect(page.locator("#artifacts li")).to_have_count(1)
        expect(page.locator("#artifacts")).to_contain_text(
            hashlib.sha256(data).hexdigest()
        )
        assert len(escaped) == 2 and escaped[0] == escaped[1]
        with page.expect_download() as pending:
            page.get_by_role("button", name="Télécharger " + name).click()
        download = pending.value
        assert download.suggested_filename == name
        assert download.path().read_bytes() == data

        page.locator("#experiment-select").select_option(other)
        expect(page.locator("#artifact-list-status")).to_have_text(
            "Aucun fichier joint."
        )
        expect(page.locator("#artifacts li")).to_have_count(0)
        page.locator("#experiment-select").select_option(experiment)
        expect(page.locator("#artifacts li")).to_have_count(1)
        page.locator("#disconnect").click()
        expect(page.locator("#artifacts li")).to_have_count(0)
        expect(page.locator("#artifact-file")).to_be_disabled()
        assert not errors, errors
        browser.close()
    print(
        "Chromium: upload, lost confirmation, exact retry, hash, download and isolation passed."
    )


if __name__ == "__main__":
    main()
