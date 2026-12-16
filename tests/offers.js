// Scoped to the current Playwright document. Never loaded by the site.
module.exports = (page, offers) =>
  page.evaluate((offers) => {
    const d = selectedProfile.nflData;
    const date = (ms) => new Date(Date.now() + ms).toISOString();
    d.propEvent = {
      id: "fixture",
      startsAt: date(3600000),
      offers: offers.map((offer, i) => ({
        event: "fixture",
        player: d.id,
        book: "Fixture " + i,
        side: "Over",
        price: -110,
        market: "passing_yards",
        updatedAt: date(-1000),
        expiresAt: date(300000),
        ...offer,
      })),
    };
    renderProfile("Props");
  }, offers);
