const form = document.querySelector("#contribution-form");
const copyButton = document.querySelector("#copy-contribution");
const formStatus = document.querySelector("#form-status");
const recipient = "olivier@l0g.fr";

const contributionEnglish = document.documentElement.lang === "en";
const messageText = (fr, en) => contributionEnglish ? en : fr;

const publicSources = (value) => {
  const lines = value.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (!lines.length || lines.length > 8) return null;
  try {
    return lines.every((line) => ["http:", "https:"].includes(new URL(line).protocol)) ? lines : null;
  } catch {
    return null;
  }
};

const buildMessage = () => {
  if (!form || !form.reportValidity()) return null;
  const data = new FormData(form);
  const sources = publicSources(String(data.get("sources") ?? ""));
  if (!sources) {
    if (formStatus) formStatus.textContent = messageText("Ajoutez entre un et huit liens publics valides, un par ligne.", "Enter one to eight valid public links, one per line.");
    form.querySelector("[name='sources']")?.focus();
    return null;
  }
  const scopes = contributionEnglish
    ? Array.from(form.querySelectorAll('input[name="scope"]:checked'), input => input.nextElementSibling?.textContent ?? input.value)
    : data.getAll("scope").map(String);
  const name = contributionEnglish ? form.querySelector('select[name="platform"] option:checked')?.textContent : data.get("platform");
  const platform = String(name ?? "").replace(/[\r\n]+/g, " ").slice(0, 120);
  const lines = [
    `${messageText("Plateforme : ", "Platform: ")}${platform}`,
    `${messageText("Lien avec la plateforme : ", "Relationship to the platform: ")}${String(data.get("relationship") ?? "")}`,
    `${messageText("Points concernés : ", "Topics: ")}${scopes.length ? scopes.join(", ") : messageText("Non précisé", "Unspecified")}`,
    "",
    messageText("Information proposée :", "Suggested update:"),
    String(data.get("details") ?? "").slice(0, 5000),
    "",
    messageText("Sources publiques :", "Public sources:"),
    ...sources.map((source) => `- ${source}`),
    "",
    `${messageText("Contact : ", "Contact: ")}${String(data.get("contactName") ?? "").slice(0, 100)}`,
    `${messageText("Email : ", "Email: ")}${String(data.get("contactEmail") ?? "").slice(0, 180)}`,
  ];
  return { platform, body: lines.join("\n") };
};

form?.addEventListener("submit", (event) => {
  event.preventDefault();
  const message = buildMessage();
  if (!message) return;
  if (formStatus) formStatus.textContent = messageText("Votre logiciel de messagerie va s’ouvrir. Vérifiez le message avant de l’envoyer.", "Your email app will open. Review the message before sending it.");
  location.href = `mailto:${recipient}?subject=${encodeURIComponent(`PA Check · ${messageText("mise à jour", "Suggested update for")} ${message.platform}`)}&body=${encodeURIComponent(message.body)}`;
});

copyButton?.addEventListener("click", async () => {
  const message = buildMessage();
  if (!message) return;
  try {
    await navigator.clipboard.writeText(message.body);
    if (formStatus) formStatus.textContent = messageText("Dossier copié. Vous pouvez l’envoyer à olivier@l0g.fr.", `Copied. You can email the update to ${recipient}.`);
  } catch {
    if (formStatus) formStatus.textContent = messageText("La copie a été refusée par le navigateur. Utilisez le bouton Préparer mon message.", "Your browser blocked copying. Select Prepare my message instead.");
  }
});

const requestedPlatform = new URLSearchParams(location.search).get("plateforme");
const platformSelect = form?.elements.namedItem("platform");
if (requestedPlatform && platformSelect instanceof HTMLSelectElement) {
  const matchingOption = Array.from(platformSelect.options).find(
    (option) => option.value.toLocaleLowerCase("fr") === requestedPlatform.toLocaleLowerCase("fr"),
  );
  if (matchingOption) platformSelect.value = matchingOption.value;
}
