const input = document.querySelector("#q");
const cards = [...document.querySelectorAll("[data-search]")];
const empty = document.querySelector("#empty");

if (input && cards.length) {
  const apply = () => {
    const query = input.value.trim().toLowerCase();
    let shown = 0;
    for (const card of cards) {
      const match = !query || card.dataset.search.includes(query);
      card.hidden = !match;
      if (match) shown += 1;
    }
    if (empty) empty.hidden = shown !== 0;
  };
  input.addEventListener("input", apply);
}
