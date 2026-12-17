import { test,expect } from "@playwright/test";

test("offline dashboard, disabled media, navigation and skills",async({page})=>{
  test.skip(!process.env.GO_SMOKE_ISOLATED,"Requires the paid-disabled smoke server");
  const errors:string[]=[];
  page.on("pageerror",e=>errors.push(e.message));
  await page.goto("/");
  await expect(page.getByText("Direct your next",{exact:false})).toBeVisible({timeout:45000});
  await page.getByRole("button",{name:"Toggle sidebar"}).click();
  await expect(page.getByRole("button",{name:"Toggle sidebar"})).toHaveAttribute("aria-expanded","false");
  await page.getByRole("button",{name:"Media studio",exact:true}).click();
  await expect(page.getByRole("button",{name:"Media studio",exact:true})).toHaveAttribute("aria-current","page");
  await expect(page.getByRole("heading",{name:"Media studio"})).toBeVisible({timeout:10000});
  await expect(page.getByText(/Paid generation disabled/)).toBeVisible({timeout:12000});
  await page.getByRole("button",{name:"AUDIO",exact:true}).click();
  await expect(page.getByRole("button",{name:"Review paid generation"})).toBeDisabled();
  await page.getByRole("button",{name:"3D",exact:true}).click();
  await expect(page.getByText(/Asset title/)).toBeVisible();
  await page.keyboard.press("Control+k");
  await page.getByRole("dialog").getByRole("textbox").fill("saved skills");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading",{name:"fal Agent skills"})).toBeVisible();
  for(const width of [768,390]){
    await page.setViewportSize({width,height:844});
    if(width<768)await page.getByRole("button",{name:"Open navigation menu"}).click();
    await page.getByRole("button",{name:"Media studio",exact:true}).click();
    await expect(page.getByRole("heading",{name:"Media studio"})).toBeVisible();
    expect(await page.locator("main").evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
  }
  expect(errors).toEqual([]);
});
