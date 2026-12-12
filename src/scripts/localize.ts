// Render site-authored labels only. Identifiers, filter values and input files
// stay in their original representation for the domain logic.
export const english = document.documentElement.lang === "en";
export const localPath = (href: string): string =>
  english && /^\/(?!\/|en\/)/.test(href) ? `/en${href}` : href;

const payload = document.querySelector<HTMLTemplateElement>("#english-messages")?.content.textContent;
const labels = new Map<string, string>(payload ? JSON.parse(payload) : []);

export function localText(value: string): string {
  if (!english || !value) return value;
  const text = value.trim().replace(/\s+/g, " ");
  const exact = labels.get(text);
  if (exact) return exact;
  const prefix: [string, string][] = [
    ["Vous pouvez garder ", "You can keep "],
    ["Vérifiez votre offre avant de garder ", "Check your plan before you keep "],
    ["Une autre solution est nécessaire pour ", "You’ll need another service for "],
    ["Il reste un point à compléter pour ", "One detail to check for "],
    ["Vérifiez l'activation dans ", "Check that e-invoicing is active in "],
    ["Il reste à activer ", "Activate "],
    ["Import publié : ", "Supported import: "],
  ];
  for (const [fr, en] of prefix) if (text.startsWith(fr)) return en + text.slice(fr.length);
  const ready = /^Votre parcours (.+) semble prêt$/.exec(text);
  if (ready) return `Your ${ready[1]} setup appears ready`;
  const target = text.split(", ");
  if (target.length > 1 && target.every(item => ["Indépendants", "TPE", "PME", "ETI", "Grands comptes"].includes(item))) {
    return target.map(localText).join(", ");
  }
  if (text.includes(" · ")) return text.split(" · ").map(localText).join(" · ");
  if (/réception|émission|e-reporting/.test(text)) {
    const fields = (s: string) => s.replace(/(?:la )?réception/gi, "receiving invoices")
      .replace(/(?:l')?émission/gi, "sending invoices").replace(/l'e-reporting/g, "e-reporting").replaceAll(" et ", " and ");
    const types = /^(Documenté|À confirmer|Non couvert) : (.+)$/.exec(text);
    if (types) return `${types[1] === "Documenté" ? "Documented" : types[1] === "Non couvert" ? "Unavailable" : "Unconfirmed"}: ${fields(types[2]!)}`;
    const pending = /^(.+?) (?:restent|reste) à confirmer pour (.+)$/.exec(text);
    if (pending) return `Check whether ${pending[2]} supports ${fields(pending[1]!)}`;
    const missing = /^(.+?) (?:ne sont pas disponibles|n'est pas disponible) pour (.+)$/.exec(text);
    if (missing) return `Unavailable for ${missing[2]}: ${fields(missing[1]!)}`;
    const confirm = /^Les informations (?:publiques|disponibles) ne permettent pas encore de confirmer (.+?)\.$/.exec(text);
    if (confirm) return "Public information does not yet confirm " + fields(confirm[1]!.replace("pour toutes les entreprises", "for all companies")) + ".";
    const absent = /^Les informations consultées indiquent que (.+?) (?:ne sont pas disponibles|n'est pas disponible)\.$/.exec(text);
    if (absent) return "The sources list these features as unavailable: " + fields(absent[1]!) + ".";
    const action = /^(Trouvez une solution pour|Confirmez) (.+)$/.exec(text);
    if (action) return (action[1] === "Confirmez" ? "Confirm " : "Find a solution for ") + fields(action[2]!);
    const question = /^Demandez à l'éditeur si (.+?) (sera disponible|est bien inclus).+$/.exec(text);
    if (question) return `Ask the provider ${question[2] === "sera disponible" ? "when your business will have access to" : "whether your plan includes"} ${fields(question[1]!)}.`;
    const written = /^Demandez à l'éditeur de confirmer par écrit que votre offre active bien (.+?) pour la réception/.exec(text);
    if (written) return `Ask the provider for written confirmation that your plan activates ${written[1]} for sending, receiving and e-reporting.`;
  }
  if (text.startsWith("Champ structuré absent : ")) return "Missing structured field: " + localText(text.slice("Champ structuré absent : ".length));
  const blockers = /^(\d+) points? bloquants? à corriger$/.exec(text);
  if (blockers) return `${blockers[1]} blocking issue${blockers[1] === "1" ? "" : "s"} to fix`;
  const passed = /^(\d+) contrôles réussis(?:, (\d+) points? à vérifier)?\.$/.exec(text);
  if (passed) return `${passed[1]} check${passed[1] === "1" ? "" : "s"} passed${passed[2] ? `, ${passed[2]} to review` : ""}.`;
  const count = /^(\d+) (lignes? structurées?|ventilations? TVA complètes?|mois)$/.exec(text);
  if (count) {
    const unit = count[2] === "mois" ? "month" : count[2]!.startsWith("ligne") ? "structured invoice line" : "complete VAT breakdown";
    return `${count[1]} ${unit}${count[1] === "1" ? "" : "s"}`;
  }
  const price = /^(dès )?(\d+(?: \d{3})*)(,\d+)? € HT$/.exec(text);
  if (price) {
    const amount = price[2]!.replaceAll(" ", ",") + (price[3]?.replace(",", ".") ?? "");
    return `${price[1] ? "from " : ""}€${amount} excluding VAT`;
  }
  return value;
}
