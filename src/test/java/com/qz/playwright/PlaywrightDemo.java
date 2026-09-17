package com.qz.playwright;

import com.microsoft.playwright.Browser;
import com.microsoft.playwright.Page;
import com.microsoft.playwright.Playwright;

public class PlaywrightDemo {
    public static final boolean HEADLESS = true;
    public static void main(String[] args) {
        try (Playwright playwright = Playwright.create()) {
            Browser browser = PlaywrightUtils.launchChromium(playwright, HEADLESS);
            Page page = browser.newPage();
            PlaywrightUtils.navigateAndVerifyTitle(page, "https://www.google.com/", "Google");
            //assertThat(page).hasTitle(Pattern.compile("Gooooogle "));
            //  page.locator("input[id=\"input\"]").fill("Playwright");
            //  page.locator("input[value=\"Google Search\"]").click();
        }
        catch (Exception e) {
            e.printStackTrace();
        }
    }
}
