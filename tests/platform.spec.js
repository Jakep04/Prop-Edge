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
async function player(page,name="Josh Allen"){
 await page.goto("/");
 await page.locator("#homeSearch").fill(name);
 await page.locator("#homeMatches .playerLink").first().click();
 await expect(page.locator("#profile.active")).toBeVisible();
}
test("venue filters use actual log rows for both sports",async({page})=>{
 for(const [name,key] of [["Josh Allen","passing_yards"],["Luka Doncic","points"]]){
 await player(page,name);
 await page.locator('[data-market="'+key+'"]').click();
 await page.locator(".marketDetail .splitFilter").getByText("Away").click();
 const count=await page.evaluate(()=>selectedProfile.nflData.games.filter(g=>g.venue_side==="away").length);
 expect(count).toBeGreaterThan(0);
 await expect(page.locator(".marketDetail .bars button").first()).toBeVisible();
 await page.locator("#profileTabs").getByText("Game Log").click();
 await page.locator("#profileBody .splitFilter").getByText("Away").click();
 await expect(page.locator("#profileBody tbody tr")).toHaveCount(count);
 await fits(page);
 }
});
