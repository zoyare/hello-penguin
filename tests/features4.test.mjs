// 追加功能逐项测试：1 换装（后续功能继续往这里加）
import assert from "node:assert";
import { readFileSync } from "node:fs";
import { applyBuyOutfit, applyEquipOutfit, normalizeOutfit, normalizeStore, stateFromStore, defaultStore } from "../app/lib/pet-core.ts";

let passed = 0;
function test(name, fn) { fn(); passed++; console.log(`ok ${passed} - ${name}`); }
const seed = (coins=100) => { const s=defaultStore(); s.pet.coins=coins; s.pet.name="小企鹅"; return s; };

test("1 换装：金币不足不扣费不拥有", () => {
  const s=seed(10); const r=applyBuyOutfit(s,"ice-hat");
  assert.equal(r.ok,false); assert.equal(s.pet.coins,10); assert.deepEqual(s.outfit.owned,[]);
});
test("1 换装：购买扣币、自动穿上、重复购买不重复扣", () => {
  const s=seed(100); const r=applyBuyOutfit(s,"ice-hat");
  assert.equal(r.ok,true); assert.equal(s.pet.coins,70); assert.equal(r.pet.outfit.equipped.head,"ice-hat");
  const again=applyBuyOutfit(s,"ice-hat"); assert.equal(again.ok,true); assert.equal(s.pet.coins,70);
});
test("1 换装：同槽替换、点已穿脱下、全部脱下、未拥有拒绝", () => {
  const s=seed(200); applyBuyOutfit(s,"ice-hat"); applyBuyOutfit(s,"bow");
  assert.equal(s.outfit.equipped.head,"bow");
  assert.equal(applyEquipOutfit(s,"bow").pet.outfit.equipped.head,undefined);
  applyEquipOutfit(s,"ice-hat"); applyBuyOutfit(s,"glasses");
  assert.equal(applyEquipOutfit(s,"").pet.outfit.equipped.face,undefined);
  assert.equal(applyEquipOutfit(s,"crown").ok,false);
});
test("1 换装：normalize 过滤坏数据且未拥有不能装备", () => {
  assert.deepEqual(normalizeOutfit({owned:["ice-hat","bad"],equipped:{head:"ice-hat",face:"glasses"}}),
    {owned:["ice-hat"],equipped:{head:"ice-hat"}});
  const s=normalizeStore({...seed(),outfit:{owned:["glasses"],equipped:{face:"glasses"}}});
  assert.equal(stateFromStore(s,false).pet.outfit.equipped.face,"glasses","访客可看装扮");
});
test("1 换装：面板商店与身上叠加，访客购买走主人守卫", () => {
  const pet=readFileSync(new URL("../app/components/Pet.tsx",import.meta.url),"utf8");
  assert.match(pet,/Pengu 换装/); assert.match(pet,/OutfitOverlay/);
  assert.match(pet,/guardOwner\(\)\) outfitMut\.mutate/);
  assert.match(pet,/pet\.name === "小企鹅" \? "Pengu"/);
});
console.log(`features4: ${passed} passed`);
