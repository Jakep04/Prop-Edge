const {test,expect}=require("@playwright/test");
async function fits(page){
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
}
test("cross-sport keyboard search and permanent navigation",async({page})=>{
 await page.goto("/");
 const field=page.locator("#homeSearch");
 await field.fill("luka doncic");
 await expect(page.locator("#homeMatches button").first()).toContainText("NBA");
 await field.press("ArrowDown");
 await page.keyboard.press("Enter");
 await expect(page.locator("#profile.active")).toContainText("LUKA DONCIC");
 await expect(page.locator(".quick")).toBeInViewport();
 await fits(page);
 await page.setViewportSize({width:320,height:680});
 await fits(page);
 await page.locator("#findAnywhere").click();
 await expect(field).toBeFocused();
 await field.fill("buffalo");
 await expect(page.locator("#homeMatches")).toContainText("Bills");
 await field.press("Escape");
 await expect(field).toHaveValue("");
 await fits(page);
});
