"use client"

/** The picture for the app. */
import { T } from "@/components/site/t"
import { useTr } from "@/lib/ui-language"
import Image from "next/image"

export const SecretStep = ({ qrImage, secret }: { qrImage: string | null; secret: string }) => {
  const tr = useTr()

  return (
    <div className="grid md:grid-cols-2 gap-6 mb-8">
      <div className="rounded-lg border border-border/50 bg-card flex flex-col items-center p-4">
        {qrImage ? (
          <Image src={qrImage} alt={tr("2FA QR")} width={220} height={220} className="w-48 h-48" unoptimized />
        ) : (
          <p className="text-sm text-foreground/60"><T>QR code unavailable</T></p>
        )}
        <p className="mt-3 text-xs text-foreground/60 text-center">
          <T>Scan with Google authenticator, Authy, or 1Password</T>
        </p>
      </div>
      <div className="space-y-4">
        <div>
          <p className="text-sm font-semibold mb-2"><T>Secret key</T></p>
          <code className="block w-full bg-background border border-border rounded-lg p-3 text-sm break-all">
            {secret}
          </code>
        </div>
      </div>
    </div>
  )
}
