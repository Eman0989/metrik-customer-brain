import type { ReactNode } from "react";
// Older demo servers send a single prose paragraph. Keep the stream intact for history and source inspection.
export function readable(raw: string) {
  return raw
    .replace(
      /Confirm your objective and integration access first\. These are proposed trials based on public examples\. Try a supervised example\./,
      "Start with one repeatable task you can check yourself. These ideas come from public examples. Confirm you have access to the tools involved.",
    )
    .replace(/^([^.\n]+)\. Suggested for [^.\n]+ teams\. (.+)$/gm, "**$1**\n$2")
    .replace(/^Measure (.+)$/gm, "Track: $1")
    .replace(
      /Adoption is ([\d.]+%) with a gap of (\d+) users\. Check onboarding, permissions and workflow fit before attributing a cause\. Start with one of your (\d+) active users\. Pair them with two colleagues on a supervised task before inviting the remaining team\. Review accepted outputs and credits together\./,
      "You have **$3 active users**. That’s $1 of the team you planned for, leaving $2 people to reach.\n\nWe can’t tell why they haven’t started. Ask what got in the way of their first task.\n\nPair an active user with two colleagues and review the results and credits together.",
    )
    .replace(
      /Credit use is ([\d.]+%) and task success is ([\d.]+%)\. (.+?) Task success alone cannot establish business value\./,
      "The team used **$1 of its credits** and **$2 of tasks succeeded**.\n\n**Next step:** $3 Ask which outputs were actually useful.",
    )

    .replace(/^Synthetic demo\. /, "")
    .replace(
      /Monthly contribution ([-$.,\d]+), margin ([-.\d]+%). Contribution excludes other expenses and is distinct from net profit. Verify unreported expenses before making a profitability decision. Preview includes only infrastructure and support costs\./,
      "Monthly contribution is **$1**, a **$2** margin.\n\nThat includes infrastructure and support costs only. We need the remaining expenses to work out net profit.\n\n**Next step:** Check which costs are missing before deciding what to change.",
    )
    .replace(
      /Hypothetical projection for (\d+) people at ([\d.]+%) optimisation\. You would use ([\d.]+) credits against (\d+) available, a shortfall of ([\d.]+)\. Same usage per active user for one comparable period\. Test a small group first\./,
      "With **$1 people** and a $2 reduction in credits per person, here’s the hypothetical estimate.\n\n- Credits needed: **$3**\n- Available: $4\n- Shortfall: **$5 credits**\n\nThis assumes the same workload per person. Try a small group first and compare usage over the same period.",
    )
    .replace(
      /Hypothetical linear projection for (\d+) users at ([\d.]+%) optimisation\. Projected credits (\d+), capacity shortfall (\d+) credits\. Assumes unchanged work per user before optimisation\. Pilot a smaller group first\./,
      "With **$1 users**, the team would need about **$3 credits**.\n\n- Credit reduction per person: $2\n- Shortfall: **$4 credits**\n\nThis hypothetical estimate assumes the same workload per person. Try a smaller group first.",
    )
    .replace(
      /\b(EXPAND|OPTIMISE|RECOVER|INVESTIGATE|ONBOARD|RETAIN|MONITOR) — /g,
      (_, v) => "\n\n**" + v[0] + v.slice(1).toLowerCase() + ":** ",
    )
    .replace(
      /With (\*\*\d+ people\*\*) and a 0% reduction in credits per person/g,
      "With $1 at today’s usage per person",
    )
    .replace(/(?<![\w$.,])(-?)(\d[\d,]*) cents\b/g, (_, sign, n) => {
      const a = n.replaceAll(",", "").padStart(3, "0");
      return sign + "$" + a.slice(0, -2) + (a.endsWith("00") ? "" : "." + a.slice(-2));
    })
    .replace(/(?<![\w.,])(?:\d{5,}|(?!19\d\d|20\d\d)\d{4})\b/g, (n) =>
      n.replace(/\B(?=(\d{3})+(?!\d))/g, ","),
    )
    .replace(/(^|\s|\*\*)-(?=\$|\d)/g, "$1−");
}
function inline(str: string) {
  return str
    .split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/)
    .map((v, i) =>
      i % 2 === 0 ? (
        v
      ) : v.startsWith("**") ? (
        <strong key={i}>{v.slice(2, -2)}</strong>
      ) : v.startsWith("*") ? (
        <em key={i}>{v.slice(1, -1)}</em>
      ) : (
        <code key={i}>{v.slice(1, -1)}</code>
      ),
    );
}
const cells = (v: string) =>
  v
    .trim()
    .replace(/^\||\|$/g, "")
    .split("|")
    .map((x) => x.trim());
export function Markdown({ text }: { text: string }) {
  const lines = text.split("\n"),
    out: ReactNode[] = [];
  for (let i = 0; i < lines.length;) {
    const line = lines[i++].trim(),
      key = i;
    if (!line) continue;
    if (/^Try (this prompt — |asking Viktor: )/.test(line)) {
      out.push(
        <details key={key}>
          <summary>Suggested prompt</summary>
          <p>{line.replace(/^Try (this prompt — |asking Viktor: )/, "")}</p>
        </details>,
      );
      continue;
    }
    if (line.includes("|") && lines[i]?.includes("|") && cells(lines[i]).every((x) => /^:?-+:?$/.test(x))) {
      i++;
      const rows = [];
      while (lines[i]?.includes("|")) rows.push(cells(lines[i++]));
      out.push(
        <div key={key} tabIndex={0}>
          <table aria-label="Comparison">
            <thead>
              <tr>
                {cells(line).map((x, j) => (
                  <th key={j} scope="col">
                    {inline(x)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, j) => (
                <tr key={j}>
                  {r.map((x, k) => (
                    <td key={k}>{inline(x)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
    } else if (/^([-*]|\d+\.) /.test(line)) {
      const Tag = /^\d/.test(line) ? "ol" : "ul",
        re = Tag === "ol" ? /^\d+\. / : /^[-*] /,
        items = [line];
      while (lines[i] && re.test(lines[i].trim())) items.push(lines[i++].trim());
      out.push(
        <Tag key={key}>
          {items.map((x, j) => (
            <li key={j}>{inline(x.replace(re, ""))}</li>
          ))}
        </Tag>,
      );
    } else
      out.push(
        /^#{1,6} /.test(line) ? (
          <h4 key={key}>{inline(line.replace(/^#+ /, ""))}</h4>
        ) : (
          <p key={key}>{inline(line)}</p>
        ),
      );
  }
  return out;
}
