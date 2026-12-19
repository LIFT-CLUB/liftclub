import Image from "next/image";
import Link from "next/link";
import mark from "../../public/liftclub-mark.png";

export function Logo({
  tone = "dark",
  size = "default",
}: {
  tone?: "dark" | "light";
  size?: "default" | "large";
}) {
  const light = tone === "light";
  const large = size === "large";

  return (
    <Link
      href="/"
      className="flex items-center gap-2 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-600"
    >
      <Image
        src={mark}
        alt=""
        loading="eager"
        className={large ? "size-10 min-[420px]:size-14" : "size-10"}
      />
      <span
        className={`${large ? "text-xl min-[420px]:text-3xl" : "text-xl"} font-extrabold tracking-tight italic`}
      >
        <span className={light ? "text-white" : "text-brand-700"}>Lift</span>
        <span className={light ? "text-leaf-400" : "text-leaf-600"}>Club</span>
      </span>
    </Link>
  );
}
