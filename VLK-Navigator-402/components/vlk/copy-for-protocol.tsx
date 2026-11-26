"use client";

import { useId, useState } from "react";
import { toast } from "sonner";
import { Copy } from "lucide-react";
import { copyPlainText } from "@/lib/vlk-clipboard";
import { Button } from "@/components/ui/button";

/**
 * Кнопка «Скопіювати для протоколу».
 *
 * Текст складають виключно збірники з lib/vlk-report.ts — тут не формується
 * жодного формулювання. Якщо браузер відмовив у доступі до буфера (політика
 * сторінки, старий браузер, офлайн-кіоск), з'являється поле з готовим текстом:
 * лікар не лишається без результату через відмову API.
 */
export function CopyForProtocol({
  text,
  label = "Скопіювати для протоколу",
  success = "Текст для протоколу скопійовано",
  variant = "outline",
}: {
  text: string;
  label?: string;
  success?: string;
  variant?: "outline" | "ghost";
}) {
  const [manual, setManual] = useState(false);
  const fieldId = useId();
  if (!text) return null;
  return (
    <div className="copy-for-protocol">
      <Button
        type="button"
        variant={variant}
        className="min-h-11"
        data-copy-for-protocol
        onClick={async () => {
          if (await copyPlainText(text)) {
            setManual(false);
            toast.success(success);
          } else setManual(true);
        }}
      >
        <Copy aria-hidden="true" />
        {label}
      </Button>
      {manual ? (
        <div className="manual-protocol-copy mt-2">
          <label htmlFor={fieldId} className="text-sm">
            Автоматичне копіювання недоступне. Виділіть і скопіюйте текст:
          </label>
          <textarea
            id={fieldId}
            data-manual-protocol-copy
            autoFocus
            readOnly
            value={text}
            onFocus={(event) => event.currentTarget.select()}
            className="mt-2 h-40 w-full rounded-md border border-input bg-background p-2 text-sm"
          />
          <Button type="button" variant="ghost" className="min-h-11" onClick={() => setManual(false)}>
            Приховати поле
          </Button>
        </div>
      ) : null}
    </div>
  );
}
