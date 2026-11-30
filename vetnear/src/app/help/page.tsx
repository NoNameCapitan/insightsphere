import Image from "next/image";
import Link from "next/link";
import { NeedRouter } from "@/components/NeedRouter";
import styles from "@/components/AtlasGuide.module.css";

export default function HelpPage() {
  return (
    <div className={styles.wrap}>
      <Link href="/" className={styles.back}>← Головна</Link>
      <div className={styles.helpLayout}>
        <header className={styles.helpIntro}>
          <h1>Що потрібно вашому <em>улюбленцю?</em></h1>
          <p>Оберіть, яка допомога потрібна, щоб знайти відповідний заклад у Києві.</p>
          <Image src="/atlas/care-hands.webp" width={770} height={305} alt="" unoptimized className={styles.hand} />
        </header>
        <NeedRouter />
      </div>
    </div>
  );
}
