import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { BrandAvatar, InstitutionAvatar, PastelAvatar } from "./Card";
import { BankBadge } from "./BankBadge";

describe("Cash, UPI, metal, and fallback entity marks", () => {
  it("renders a cash wallet icon instead of the letter C", () => {
    const avatar = renderToStaticMarkup(
      <InstitutionAvatar institution={null} nickname="Cash" size="sm" />
    );
    expect(avatar).toContain('data-entity-mark="cash"');
    expect(avatar).not.toMatch(/>C</);

    const badge = renderToStaticMarkup(
      <BankBadge institution={null} fallbackLabel="Cash" />
    );
    expect(badge).toContain('data-entity-mark="cash"');
    expect(badge).not.toContain("CA");
  });

  it("renders a UPI mark instead of the letter U", () => {
    const brand = renderToStaticMarkup(<BrandAvatar label="UPI" size="md" />);
    expect(brand).toContain('data-entity-mark="upi"');
    expect(brand).not.toMatch(/>U</);

    const pastel = renderToStaticMarkup(<PastelAvatar label="UPI/998877" size="sm" />);
    expect(pastel).toContain('data-entity-mark="upi"');
  });

  it("keeps merchant logos when a UPI description also names a known brand", () => {
    const html = renderToStaticMarkup(<BrandAvatar label="UPI/SWIGGY/12345" size="md" />);
    expect(html).toContain("/brands/swiggy.svg");
    expect(html).not.toContain('data-entity-mark="upi"');
  });

  it("uses a store or category icon for unmatched merchants", () => {
    const html = renderToStaticMarkup(<BrandAvatar label="Corner Store" size="md" />);
    expect(html).toContain('data-entity-mark="merchant"');
    expect(html).not.toMatch(/>C</);

    const categorized = renderToStaticMarkup(
      <BrandAvatar label="Corner Store" category="Groceries" size="md" />
    );
    expect(categorized).toContain('data-entity-mark="category"');
  });

  it("renders distinct gold and silver marks", () => {
    const gold = renderToStaticMarkup(
      <PastelAvatar label="MMTC Gold" holdingType="gold" metal="gold" size="sm" />
    );
    const silver = renderToStaticMarkup(
      <PastelAvatar label="Silver bar" holdingType="gold" metal="silver" size="sm" />
    );
    expect(gold).toContain('data-entity-mark="gold"');
    expect(silver).toContain('data-entity-mark="silver"');
    expect(gold).not.toMatch(/>G</);
    expect(silver).not.toMatch(/>S</);
  });

  it("renders MFCentral, Scapia, and stock fallbacks as icons", () => {
    const mfc = renderToStaticMarkup(<BrandAvatar label="MFCentral" size="md" />);
    expect(mfc).toContain('data-entity-mark="mfcentral"');
    expect(mfc).not.toContain("/banks/central.svg");
    expect(
      renderToStaticMarkup(<BankBadge institution="MFCentral" />)
    ).toContain('data-entity-mark="mfcentral"');
    expect(
      renderToStaticMarkup(<InstitutionAvatar institution="Scapia" nickname="Scapia" />)
    ).toContain('data-entity-mark="scapia"');
    expect(
      renderToStaticMarkup(
        <PastelAvatar label="RELIANCE" holdingType="stock" size="sm" />
      )
    ).toContain('data-entity-mark="stock"');
    expect(
      renderToStaticMarkup(
        <PastelAvatar label="Parag Parikh" holdingType="mutual_fund" size="sm" />
      )
    ).toContain('data-entity-mark="fund"');
    expect(
      renderToStaticMarkup(<PastelAvatar label="HDFC PPF" holdingType="ppf" size="sm" />)
    ).toContain('data-entity-mark="ppf"');
  });
});
