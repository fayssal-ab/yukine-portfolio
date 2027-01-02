import Image from "next/image";

export default function Logo({ size = 36, word = true }: { size?: number; word?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <span className="relative shrink-0 p-[2px]" style={{ width: size + 4, height: size + 4, background: "linear-gradient(135deg,#ff5a4a,#5fdcff)" }}>
        <Image src="/avatar.webp" alt="" width={size} height={size} priority />
      </span>
      {word && <span className="font-display text-[15px] font-bold tracking-[0.08em]">YUKINE</span>}
    </span>
  );
}
