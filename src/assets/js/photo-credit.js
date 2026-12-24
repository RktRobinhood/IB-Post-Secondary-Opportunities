/* The "i" on a photograph. CSS opens the credit on hover and focus; this lets
   Escape close it, gives a tap the focus Safari leaves out, and tells a
   screen reader whether it is open. */
const KEYS = ['Escape', 'Esc'];
const buttonOf = (el) => el?.closest?.('.photo-i')?.querySelector('.photo-i__btn');

if (typeof document !== 'undefined') {
  document.addEventListener('click', (e) => {
    const button = e.target.closest?.('.photo-i__btn');
    if (!button) return;
    button.closest('.photo-i').classList.remove('is-closed');
    button.focus();
  });
  document.addEventListener('focusin', (e) => buttonOf(e.target)?.setAttribute('aria-expanded', 'true'));
  document.addEventListener('focusout', (e) => {
    const box = e.target.closest?.('.photo-i');
    if (!box || box.contains(e.relatedTarget)) return;
    box.classList.remove('is-closed');
    buttonOf(box).setAttribute('aria-expanded', 'false');
  });
  document.addEventListener('mouseover', (e) => {
    for (const box of document.querySelectorAll('.photo-i.is-closed')) if (!box.contains(e.target) && !box.contains(document.activeElement)) box.classList.remove('is-closed');
  });
  document.addEventListener('keydown', (e) => {
    if (!KEYS.includes(e.key)) return;
    for (const box of document.querySelectorAll('.photo-i:is(:hover, :focus-within)')) {
      const button = buttonOf(box);
      if (box.contains(document.activeElement) && document.activeElement !== button) button.focus();
      box.classList.add('is-closed');
      button.setAttribute('aria-expanded', 'false');
    }
  });
}

/** Point an open or closed credit at another photograph. Without one, it is hidden. */
export function setCredit(box, credit) {
  if (!box) return;
  box.hidden = !credit?.text;
  const link = box.querySelector('.photo-credit');
  if (!credit?.text || !link) return;
  link.textContent = credit.text;
  if (credit.url && link.tagName === 'A') link.href = credit.url;
}
export const readCredit = (box) => {
  const link = box?.querySelector('.photo-credit');
  return link ? { text: link.textContent, url: link.getAttribute('href') } : null;
};
