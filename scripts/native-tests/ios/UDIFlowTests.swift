import XCTest

final class UDIFlowTests: XCTestCase {
    // The iOS accessory toolbar can sit above XCTest's keyboard frame.
    private let keyboardAccessoryClearance: CGFloat = 60

    private func assertSearchText(_ expected: String, in field: XCUIElement, file: StaticString = #filePath, line: UInt = #line) {
        // WebKit can finish displaying typed text before XCTest reads the new accessibility value.
        let typed = XCTNSPredicateExpectation(predicate: NSPredicate { _, _ in
            field.value as? String == expected
        }, object: nil)
        XCTAssertEqual(XCTWaiter.wait(for: [typed], timeout: 8), .completed,
                       "Expected search text \(expected), observed \(String(describing: field.value))",
                       file: file, line: line)
    }

    private func submitAboveKeyboard(_ button: XCUIElement, in content: XCUIElement, keyboard: XCUIElement) {
        XCTAssertTrue(button.waitForExistence(timeout: 5))
        XCTAssertTrue(content.exists)
        XCTAssertTrue(keyboard.waitForExistence(timeout: 5), "Exercise the visible keyboard before submitting")
        func reachable() -> Bool {
            var viewport = content.frame
            if keyboard.exists {
                let accessoryTop = keyboard.frame.minY - keyboardAccessoryClearance
                viewport.size.height = max(0, min(viewport.maxY, accessoryTop) - viewport.minY)
            }
            return button.isHittable && viewport.insetBy(dx: 0, dy: 10).contains(button.frame)
        }
        for _ in 0..<3 {
            if reachable() { break }
            content.swipeUp(velocity: .slow)
        }
        XCTAssertTrue(reachable(), "Search action must clear the keyboard and navigation before tapping")
        button.tap()
    }

    func testProtectedFixtureSearchAndRestoration() {
        continueAfterFailure = false
        let app = XCUIApplication(bundleIdentifier: "stream.soundweave.udi")
        addTeardownBlock {
            let attachment = XCTAttachment(screenshot: app.screenshot())
            attachment.name = "UDI-final-native-screen"
            attachment.lifetime = .keepAlways
            self.add(attachment)
        }
        app.launch()
        let web = app.webViews.firstMatch
        XCTAssertTrue(web.waitForExistence(timeout: 15), "Installed app must launch its WebView")
        let settings = web.buttons.matching(NSPredicate(format: "label BEGINSWITH %@ OR label BEGINSWITH %@", "Language and market:", "Sprache und Markt:")).firstMatch
        let controlsReady = settings.waitForExistence(timeout: 35)
        if !controlsReady {
            print("iOS fixture: WebView controls were unavailable before sign-in")
        }
        XCTAssertTrue(controlsReady, "The installed WebView must expose its controls")
        let englishSettings = web.buttons["Language and market: English"].firstMatch
        if !englishSettings.exists {
            settings.tap()
            let english = web.switches["English"].firstMatch
            XCTAssertTrue(english.waitForExistence(timeout: 5))
            XCTAssertTrue(english.isHittable)
            english.tap()
        }
        XCTAssertTrue(englishSettings.waitForExistence(timeout: 20), "Fixture search must start in English")
        XCTAssertTrue(web.staticTexts["Test environment · Simulated accounts and prices only"].firstMatch.waitForExistence(timeout: 10))
        print("iOS fixture: launched installed app (EN)")

        let main = web.otherElements["main"].firstMatch
        let field = web.textViews.firstMatch
        let submit = web.buttons["Search"].firstMatch
        let wish = "Samsung 990 PRO 2 TB"
        let offerMarker = web.staticTexts.matching(NSPredicate(format: "label BEGINSWITH %@", "TEST DATA")).firstMatch
        let sellerLinkDisabled = web.staticTexts["Test data: seller link disabled."].firstMatch
        let signOut = web.buttons["Sign out"].firstMatch

        func tapVisible(_ control: XCUIElement, in surface: XCUIElement, file: StaticString = #filePath, line: UInt = #line) {
            XCTAssertTrue(control.waitForExistence(timeout: 10), "Expected a visible control", file: file, line: line)
            for _ in 0..<4 {
                var visible = surface.frame
                let keyboard = app.keyboards.firstMatch
                if keyboard.exists {
                    let accessoryTop = keyboard.frame.minY - keyboardAccessoryClearance
                    visible.size.height = max(0, min(visible.maxY, accessoryTop) - visible.minY)
                }
                if control.isHittable && visible.insetBy(dx: 0, dy: 6).contains(control.frame) {
                    control.tap()
                    return
                }
                if control.frame.minY < visible.minY {
                    surface.swipeDown(velocity: .slow)
                } else {
                    surface.swipeUp(velocity: .slow)
                }
            }
            XCTFail("Control must clear the keyboard and navigation before tapping", file: file, line: line)
        }

        func search(_ replacement: String, replacing previous: String? = nil) {
            tapVisible(field, in: main)
            if let previous {
                field.coordinate(withNormalizedOffset: CGVector(dx: 0.95, dy: 0.5)).tap()
                field.typeText(String(repeating: XCUIKeyboardKey.delete.rawValue, count: previous.count))
            }
            field.typeText(replacement)
            assertSearchText(replacement, in: field)
            let changed = web.staticTexts["Request changed. Search again."].firstMatch
            let changedBeforeTap = changed.exists
            let keyboard = app.keyboards.firstMatch
            let keyboardBeforeTap = keyboard.exists
            let buttonBeforeTap = submit.frame
            tapVisible(submit, in: main)
            if previous == nil {
                let outcome = web.staticTexts["Search result"].firstMatch
                if !outcome.waitForExistence(timeout: 5) {
                    let keyboardAfterTap = keyboard.exists
                    print("iOS fixture: primary search did not open the result. "
                          + "Keyboard before: \(keyboardBeforeTap), after: \(keyboardAfterTap). "
                          + "Button before: \(buttonBeforeTap), after: \(submit.frame).")
                    if keyboardAfterTap {
                        let keyboardSearch = keyboard.buttons["Search"].firstMatch
                        if keyboardSearch.isHittable {
                            keyboardSearch.tap()
                            print("iOS fixture: keyboard Search opened the result: \(outcome.waitForExistence(timeout: 5))")
                        } else {
                            print("iOS fixture: keyboard Search was not reachable to XCTest")
                        }
                    } else if submit.isHittable {
                        submit.tap()
                        print("iOS fixture: Search with the keyboard closed opened the result: \(outcome.waitForExistence(timeout: 5))")
                    }
                    XCTFail("The first deliberate Search tap must open the result")
                }
            }
            if changedBeforeTap {
                let submitted = XCTNSPredicateExpectation(predicate: NSPredicate { _, _ in
                    !changed.exists
                }, object: nil)
                let result = XCTWaiter.wait(for: [submitted], timeout: 5)
                XCTAssertEqual(result, .completed, """
                    Search tap did not replace the edited-draft message.
                    Query matched: \(field.value as? String == replacement).
                    Keyboard before tap: \(keyboardBeforeTap), after tap: \(keyboard.exists).
                    Button: \(submit.frame), content: \(main.frame).
                    """)
            }
        }

        func checkOffer(_ badge: String, amount: String) {
            func resultState() -> String {
                let states = [
                    ("loading", "Searching and checking offers"),
                    ("rejectedResponse", "The response could not be checked safely"),
                    ("unavailable", "Web search is temporarily unavailable"),
                    ("transportFailure", "The connection to the offer service failed"),
                    ("expiredSession", "Your sign-in to the offer service has expired"),
                    ("invalidWish", "Describe what you want to buy as text without a web address")
                ]
                return states.map { flag, phrase in
                    let label = web.staticTexts.matching(NSPredicate(format: "label CONTAINS %@", phrase)).firstMatch
                    return "\(flag)=\(label.exists)"
                }.joined(separator: ", ")
            }
            XCTAssertTrue(offerMarker.waitForExistence(timeout: 15), "Synthetic result must be explicitly labelled. \(resultState())")
            XCTAssertTrue(web.staticTexts[badge].firstMatch.waitForExistence(timeout: 8))
            let price = web.staticTexts.matching(NSPredicate(format: "label CONTAINS %@ AND label CONTAINS %@", "CHF", amount)).firstMatch
            XCTAssertTrue(price.waitForExistence(timeout: 5))
            XCTAssertTrue(sellerLinkDisabled.waitForExistence(timeout: 5))
            XCTAssertFalse(web.links["Open offer page"].exists)
            XCTAssertFalse(web.buttons["Deal Passport"].exists)
        }

        func checkUsage(_ used: Int) {
            let usage = web.staticTexts.matching(NSPredicate(format: "label CONTAINS %@", "Test plan Plus · \(used) of 3 searches")).firstMatch
            XCTAssertTrue(usage.waitForExistence(timeout: 10))
        }

        let startTest = web.buttons["Start test"].firstMatch
        XCTAssertTrue(startTest.waitForExistence(timeout: 10))
        XCTAssertFalse(field.exists, "Login is the first action")
        tapVisible(web.buttons["Test code sign-in"].firstMatch, in: web)
        let email = web.textFields["Email address"].firstMatch
        XCTAssertTrue(email.waitForExistence(timeout: 10), "Protected search must show sign-in")
        email.tap()
        email.typeText("plus@udi.test")
        tapVisible(web.buttons["Request code"].firstMatch, in: web)
        let code = web.textFields["Six-digit code"].firstMatch
        XCTAssertTrue(code.waitForExistence(timeout: 10))
        code.tap()
        code.typeText("999999")
        tapVisible(web.buttons["Confirm code"].firstMatch, in: web)
        let rejected = web.staticTexts.matching(NSPredicate(format: "label CONTAINS %@", "incorrect or has expired")).firstMatch
        XCTAssertTrue(rejected.waitForExistence(timeout: 10), "Incorrect fixture code must be rejected")
        // The provider may invalidate a challenge after a failed verification.
        tapVisible(web.buttons["Request a new code"].firstMatch, in: web)
        let cleared = XCTNSPredicateExpectation(predicate: NSPredicate { _, _ in
            guard code.exists else { return false }
            let value = code.value as? String
            return value == nil || value == "" || value == code.placeholderValue
        }, object: nil)
        XCTAssertEqual(XCTWaiter.wait(for: [cleared], timeout: 10), .completed)
        code.tap()
        code.typeText("123456")
        tapVisible(web.buttons["Confirm code"].firstMatch, in: web)
        XCTAssertTrue(signOut.waitForExistence(timeout: 15))
        checkUsage(0)
        XCTAssertTrue(field.waitForExistence(timeout: 10), "The composer appears after sign-in")
        XCTAssertFalse(offerMarker.exists, "Sign-in must not submit the draft")
        print("iOS fixture: protected login, rejected code and explicit search gate passed")

        search(wish)
        checkOffer("Incomplete / estimate", amount: "99.00")
        XCTAssertTrue(web.staticTexts["Partially verified sources"].firstMatch.waitForExistence(timeout: 5))
        tapVisible(web.buttons["Save search"].firstMatch, in: main)
        XCTAssertTrue(web.buttons["Search saved"].firstMatch.waitForExistence(timeout: 8))
        print("iOS fixture: protected search and incomplete CHF 99.00 price passed; account search saved")

        let confirmed = "\(wish) confirmed"
        search(confirmed, replacing: wish)
        checkOffer("Confirmed total", amount: "104.00")
        print("iOS fixture: confirmed CHF 104.00 total and disabled seller link passed")

        let timeout = "UDI fixture timeout"
        search(timeout, replacing: confirmed)
        let timedOut = web.staticTexts.matching(NSPredicate(format: "label CONTAINS %@", "The search is taking too long")).firstMatch
        XCTAssertTrue(timedOut.waitForExistence(timeout: 10))
        let invalid = "UDI fixture invalid"
        search(invalid, replacing: timeout)
        let rejectedOffer = web.staticTexts.matching(NSPredicate(format: "label CONTAINS %@", "The response could not be checked safely")).firstMatch
        XCTAssertTrue(rejectedOffer.waitForExistence(timeout: 10))
        XCTAssertFalse(offerMarker.exists)
        XCTAssertFalse(web.links["Compare sellers"].exists)
        print("iOS fixture: timeout and contradictory offer rejected; no comparison link shown")
        let failing = "UDI fixture unavailable"
        search(failing, replacing: invalid)
        XCTAssertTrue(web.staticTexts["Web search is temporarily unavailable."].firstMatch.waitForExistence(timeout: 15))
        XCTAssertTrue(web.staticTexts["Not verifiable"].firstMatch.waitForExistence(timeout: 5))
        checkUsage(2)
        XCTAssertFalse(offerMarker.exists, "A failed search must clear the preceding result")
        XCTAssertEqual(field.value as? String, failing)
        print("iOS fixture: service error displayed, old offers cleared, draft retained and Plus usage stayed at 2 of 3")

        let outside = "Intenso 4 TB USB disk"
        search(outside, replacing: failing)
        XCTAssertTrue(web.staticTexts["No source can verify this search yet"].firstMatch.waitForExistence(timeout: 10))
        let unchanged = web.staticTexts.matching(NSPredicate(format: "label CONTAINS %@", "Your search allowance stays the same.")).firstMatch
        XCTAssertTrue(unchanged.waitForExistence(timeout: 5))
        XCTAssertFalse(offerMarker.exists)
        checkUsage(2)
        tapVisible(web.buttons["Edit search request"].firstMatch, in: main)
        XCTAssertEqual(field.value as? String, outside)
        print("iOS fixture: free input outside catalogue retained the draft and used no quota")

        // Use the app's draft action after checking that navigation preserved it.
        // The restored text view can place the caret at the start when refocused.
        tapVisible(web.buttons["Clear draft"].firstMatch, in: main)
        let draftCleared = XCTNSPredicateExpectation(predicate: NSPredicate { _, _ in
            guard field.exists else { return false }
            let value = field.value as? String
            return value == nil || value == "" || value == field.placeholderValue
        }, object: nil)
        XCTAssertEqual(XCTWaiter.wait(for: [draftCleared], timeout: 5), .completed)
        search("UDI fixture no offers")
        XCTAssertTrue(web.staticTexts["No matching test offers found."].firstMatch.waitForExistence(timeout: 10))
        XCTAssertTrue(offerMarker.exists, "Empty fixture search must also be marked as test data")
        XCTAssertFalse(sellerLinkDisabled.exists)
        checkUsage(3)
        print("iOS fixture: completed empty test search is distinct from restricted coverage and service failure")

        app.terminate()
        app.launch()
        XCTAssertTrue(signOut.waitForExistence(timeout: 15), "Fixture session must restore after process termination")
        checkUsage(3)
        let saved = web.links["Saved"].firstMatch
        XCTAssertTrue(saved.waitForExistence(timeout: 10))
        saved.tap()
        XCTAssertTrue(web.staticTexts[wish].firstMatch.waitForExistence(timeout: 10), "Account search must load from the protected service after relaunch")
        print("iOS fixture: sign-in, Plus usage and protected saved search restored after terminate/relaunch")
        tapVisible(web.links["Search"].firstMatch, in: web)
        XCTAssertTrue(field.waitForExistence(timeout: 10), "Return to Search for the account action")
        tapVisible(signOut, in: main)
        XCTAssertTrue(startTest.waitForExistence(timeout: 10), "Sign-out must show the test entry")
        app.terminate()
        app.launch()
        XCTAssertTrue(startTest.waitForExistence(timeout: 15), "The cleared session must stay signed out after relaunch")
        XCTAssertFalse(signOut.exists)
        print("iOS fixture: cleared Keychain session stays signed out after terminate/relaunch")
    }

    func testUnconnectedSearchAndPersistenceInBothLanguages() throws {
        continueAfterFailure = false
        let app = XCUIApplication(bundleIdentifier: "stream.soundweave.udi")
        addTeardownBlock {
            let attachment = XCTAttachment(screenshot: app.screenshot())
            attachment.name = "UDI-final-native-screen"
            attachment.lifetime = .keepAlways
            self.add(attachment)
            if self.testRun?.hasSucceeded == false { print(app.debugDescription) }
        }
        app.launch()
        let web = app.webViews.firstMatch
        XCTAssertTrue(web.waitForExistence(timeout: 15))
        print("iOS initial WebView accessibility: \(web.debugDescription.prefix(8000))")
        let microphone = web.buttons.matching(NSPredicate(format: "label == %@ OR label == %@", "Speak", "Einsprechen")).firstMatch
        XCTAssertTrue(microphone.waitForExistence(timeout: 35), "The installed WebView must expose the dictation disclosure as a button")
        let introduction = NSPredicate(format: "label CONTAINS %@ OR label CONTAINS %@", "Describe what you need", "Beschreibe deinen Wunsch")
        XCTAssertTrue(web.staticTexts.matching(introduction).firstMatch.exists, "The native introduction must be accessible")
        XCTAssertTrue(microphone.isHittable)
        microphone.tap()
        let startDictation = web.buttons.matching(NSPredicate(format: "label == %@ OR label == %@", "Start dictation", "Diktat starten")).firstMatch
        XCTAssertTrue(startDictation.waitForExistence(timeout: 15), "Explain dictation before requesting permission")
        let closeDictation = web.buttons.matching(NSPredicate(format: "label == %@ OR label == %@", "Cancel", "Abbrechen")).firstMatch
        XCTAssertTrue(closeDictation.isHittable)
        closeDictation.tap()
        let closed = XCTNSPredicateExpectation(predicate: NSPredicate(format: "exists == false"), object: startDictation)
        XCTAssertEqual(XCTWaiter.wait(for: [closed], timeout: 5), .completed)
        microphone.tap()
        XCTAssertTrue(startDictation.waitForExistence(timeout: 10), "Dictation explanation must reopen after cancellation")
        XCTAssertTrue(closeDictation.isHittable)
        closeDictation.tap()
        print("iOS: microphone explanation opened, cancelled and reopened before requesting permission")
        let wishes = ["Samsung 990 PRO 2 TB", "Samsung 990 PRO 2 TB bis CHF 500"]
        for (index, language) in ["English", "Deutsch"].enumerated() {
            let search = web.links.matching(NSPredicate(format: "label == %@ OR label == %@", "Search", "Suche")).firstMatch
            XCTAssertTrue(search.waitForExistence(timeout: 15)); search.tap()
            let settings = web.buttons.matching(NSPredicate(format: "label BEGINSWITH %@ OR label BEGINSWITH %@", "Language and market:", "Sprache und Markt:")).firstMatch
            XCTAssertTrue(settings.waitForExistence(timeout: 5)); settings.tap()
            // WebKit exposes aria-pressed buttons as native accessibility switches.
            let selector = web.switches[language].firstMatch
            XCTAssertTrue(selector.waitForExistence(timeout: 5))
            XCTAssertTrue(selector.isHittable, "Language action must be reachable in the opened settings")
            if app.statusBars.firstMatch.exists { XCTAssertGreaterThanOrEqual(selector.frame.minY, app.statusBars.firstMatch.frame.maxY, "Language control must clear the status bar") }
            selector.tap()
            // Wait for the translated accessibility tree before reopening.
            // On a busy simulator the previous label can survive the tap even
            // though WebKit eventually exposes the new language and selection.
            let translatedLabel = index == 0 ? "Language and market: English" : "Sprache und Markt: Deutsch"
            let translatedSettings = web.buttons[translatedLabel].firstMatch
            XCTAssertTrue(translatedSettings.waitForExistence(timeout: 20), "The settings label must reflect the chosen language")
            translatedSettings.tap()
            let selected = web.switches.matching(NSPredicate(format: "label == %@ AND value == %@", language, "1")).firstMatch
            XCTAssertTrue(selected.waitForExistence(timeout: 20), "The chosen UI language must remain selected")
            translatedSettings.tap()
            let field = web.textViews.firstMatch
            XCTAssertTrue(field.waitForExistence(timeout: 5))
            field.tap()
            if index > 0 {
                XCTAssertEqual(field.value as? String, wishes[index - 1], "The previous draft survives returning from Saved and changing language")
                // Replace the previous wish after changing language, with the keyboard open.
                field.coordinate(withNormalizedOffset: CGVector(dx: 0.95, dy: 0.5)).tap()
                field.typeText(String(repeating: XCUIKeyboardKey.delete.rawValue, count: wishes[index - 1].count))
                let cleared = XCTNSPredicateExpectation(predicate: NSPredicate { _, _ in
                    let value = field.value as? String
                    return field.exists && (value == nil || value == "" || value == field.placeholderValue)
                }, object: nil)
                XCTAssertEqual(XCTWaiter.wait(for: [cleared], timeout: 5), .completed, "Replacing the wish must clear the previous text")
            }
            field.typeText(wishes[index])
            assertSearchText(wishes[index], in: field)
            let submit = web.buttons[index == 0 ? "Search" : "Suchen"].firstMatch
            let content = web.otherElements["main"].firstMatch
            submitAboveKeyboard(submit, in: content, keyboard: app.keyboards.firstMatch)
            let save = web.buttons[index == 0 ? "Save search" : "Suche speichern"].firstMatch
            XCTAssertTrue(save.waitForExistence(timeout: 10), "Tapping Search must submit the draft while the keyboard is open")
            let initialStatus = index == 0
                ? "This app cannot show current offers yet. You can save your searches."
                : "Diese App zeigt noch keine aktuellen Angebote. Deine Suchwünsche kannst du speichern."
            XCTAssertTrue(web.staticTexts[initialStatus].firstMatch.waitForExistence(timeout: 5), "The entry status must describe the actual service limitation")
            let unavailable = NSPredicate(format: "label CONTAINS %@", index == 0 ? "not connected" : "noch nicht verbunden")
            XCTAssertTrue(web.staticTexts.matching(unavailable).firstMatch.waitForExistence(timeout: 5), "The submitted search must show its own missing-service error")
            func saveReachable() -> Bool {
                var viewport = content.frame
                let keyboard = app.keyboards.firstMatch
                if keyboard.exists {
                    viewport.size.height = max(0, min(viewport.maxY, keyboard.frame.minY) - viewport.minY)
                }
                return save.isHittable && viewport.insetBy(dx: 0, dy: 6).contains(save.frame)
            }
            for _ in 0..<3 {
                if saveReachable() { break }
                content.swipeUp(velocity: .slow)
            }
            XCTAssertTrue(saveReachable(), "Save action must be clear of the keyboard and navigation before tapping")
            save.tap()
            XCTAssertTrue(web.buttons[index == 0 ? "Search saved" : "Suche gespeichert"].waitForExistence(timeout: 5))
            web.links.matching(NSPredicate(format: "label == %@ OR label == %@", "Saved", "Gespeichert")).firstMatch.tap()
            XCTAssertTrue(web.staticTexts[wishes[index]].firstMatch.waitForExistence(timeout: 5))
            print("iOS \(language): text search, real missing-service error and saved search passed")
        }
        app.terminate(); app.launch()
        XCTAssertTrue(web.links["Suche"].firstMatch.waitForExistence(timeout: 10), "German selection survives relaunch")
        web.links.matching(NSPredicate(format: "label == %@ OR label == %@", "Saved", "Gespeichert")).firstMatch.tap()
        for wish in wishes { XCTAssertTrue(web.staticTexts[wish].firstMatch.waitForExistence(timeout: 5)) }
        print("iOS: saved wishes and German UI survived terminate/relaunch; no live service or voice claim")

        web.links["Suche"].firstMatch.tap()
        let savedField = web.textViews.firstMatch
        XCTAssertTrue(savedField.waitForExistence(timeout: 10))
        XCTAssertEqual(savedField.value as? String, wishes[1])
        let brief = web.buttons["Rechercheauftrag für einen Chat"].firstMatch
        XCTAssertTrue(brief.waitForExistence(timeout: 10))
        if !brief.isHittable { web.swipeUp(velocity: .slow) }
        XCTAssertTrue(brief.isHittable)
        brief.tap()
        let copy = web.buttons["Auftrag kopieren"].firstMatch
        XCTAssertTrue(copy.waitForExistence(timeout: 10))
        XCTAssertTrue(copy.isEnabled)
        print("iOS: local research brief opened from the restored search with no offer service")

        let keyWish = "Dawn of War IV Commander Edition Steam-Key Schweiz"
        savedField.coordinate(withNormalizedOffset: CGVector(dx: 0.95, dy: 0.5)).tap()
        savedField.typeText(String(repeating: XCUIKeyboardKey.delete.rawValue, count: wishes[1].count))
        savedField.typeText(keyWish)
        assertSearchText(keyWish, in: savedField)
        let main = web.otherElements["main"].firstMatch
        submitAboveKeyboard(web.buttons["Suchen"].firstMatch, in: main, keyboard: app.keyboards.firstMatch)

        let merchants = web.buttons["Händlerseiten selbst prüfen"].firstMatch
        XCTAssertTrue(merchants.waitForExistence(timeout: 10))
        let loaded = web.links["Loaded"].firstMatch
        XCTAssertFalse(loaded.isHittable, "Merchant choices stay closed until the user opens them")
        if !merchants.isHittable { main.swipeUp(velocity: .slow) }
        XCTAssertTrue(merchants.isHittable)
        merchants.tap()
        XCTAssertTrue(loaded.waitForExistence(timeout: 5))
        XCTAssertTrue(web.links["Gamesplanet"].firstMatch.exists)
        XCTAssertTrue(web.staticTexts["Gesamtpreis, Verfügbarkeit und Gutschein sind ungeprüft."].firstMatch.exists)
        print("iOS: manual merchant choices opened with an explicit unverified status and no offer service")
    }
}
