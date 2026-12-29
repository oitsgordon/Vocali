import type { LucideIcon } from "lucide-react";

const tones = {
  teal: "bg-vocali-teal/12 text-vocali-teal-ink",
  orange: "bg-vocali-orange/12 text-vocali-orange [&_.lucide-flame]:fill-current",
  onDark: "bg-white/12 text-vocali-orange",
};

/** The rounded square behind a card or list icon. One size, one icon scale. */
export function IconTile({
  icon: Icon,
  tone = "teal",
}: {
  icon: LucideIcon;
  tone?: keyof typeof tones;
}) {
  return (
    <span
      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-tile ${tones[tone]}`}
    >
      <Icon aria-hidden="true" className="h-[1.375rem] w-[1.375rem]" />
    </span>
  );
}
