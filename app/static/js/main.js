// Subtle interactive glow that follows the cursor on hover
document.addEventListener("mousemove", (e) => {
  const cards = document.querySelectorAll(".card");
  for (const card of cards) {
    const rect = card.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    if (mx >= 0 && my >= 0 && mx <= rect.width && my <= rect.height) {
      card.style.setProperty("--mx", `${mx}px`);
      card.style.setProperty("--my", `${my}px`);
    }
  }
});

