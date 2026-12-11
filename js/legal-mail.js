// Baut die E-Mail-Adresse erst im Browser zusammen.
// Im HTML steht sie nur rückwärts und in Teilen, damit Spam-Bots,
// die den Quelltext nach Adressen durchsuchen, sie nicht finden.
const reverse = (text) => [...text].reverse().join("");

document.querySelectorAll(".legal-mail[data-u][data-d]").forEach((el) => {
  const address = `${reverse(el.dataset.u)}@${reverse(el.dataset.d)}`;
  const link = document.createElement("a");
  link.href = `mailto:${address}`;
  link.textContent = address;
  el.replaceChildren(link);
});
