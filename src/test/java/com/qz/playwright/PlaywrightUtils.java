package com.qz.playwright;

import com.microsoft.playwright.Browser;
import com.microsoft.playwright.BrowserType;
import com.microsoft.playwright.Page;
import com.microsoft.playwright.Playwright;
import java.util.regex.Pattern;

import static com.microsoft.playwright.assertions.PlaywrightAssertions.assertThat;

/**
 * Shared helpers for launching browsers and performing common page assertions,
 * factored out of the duplicated setup logic in the individual test/demo classes.
 */
public final class PlaywrightUtils {

    private PlaywrightUtils() {
    }

    public static Browser launchChromium(Playwright playwright, boolean headless) {
        return playwright.chromium().launch(new BrowserType.LaunchOptions().setHeadless(headless));
    }

    public static Browser launchChromium(Playwright playwright, boolean headless, double timeout) {
        return playwright.chromium()
                .launch(new BrowserType.LaunchOptions().setTimeout(timeout).setHeadless(headless));
    }

    public static void navigateAndVerifyTitle(Page page, String url, String titleRegex) {
        page.navigate(url);
        System.out.println("Page title - " + page.title());
        assertThat(page).hasTitle(Pattern.compile(titleRegex));
    }
}
