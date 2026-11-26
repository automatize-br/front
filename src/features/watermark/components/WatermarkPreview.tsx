import type { CSSProperties, ReactNode } from 'react'
import {
  WATERMARK_CONTRAST_OPACITY,
  WATERMARK_LOGO_PADDING_RATIO,
  WATERMARK_LOGO_SIZE_RATIOS,
  WATERMARK_MARGIN_RATIO,
  WATERMARK_TEXT_PADDING_RATIO,
  WATERMARK_TEXT_SIZE_RATIOS,
} from '../../../types/watermark.ts'
import type { IWatermarkSettingsInput, WatermarkPosition } from '../../../types/watermark.ts'

const POSITION_STYLES: Record<WatermarkPosition, CSSProperties> = {
  'top-left': { top: 0, left: 0 },
  'top-right': { top: 0, right: 0 },
  'bottom-left': { bottom: 0, left: 0 },
  'bottom-right': { bottom: 0, right: 0 },
}

interface WatermarkPreviewProps {
  settings: IWatermarkSettingsInput
  logoUrl: string | null
}

function contrastBox(settings: IWatermarkSettingsInput, padding: number, children: ReactNode): ReactNode {
  const style: CSSProperties = {
    display: 'inline-block',
    ...(settings.contrastBackground
      ? {
          background: `rgba(0, 0, 0, ${WATERMARK_CONTRAST_OPACITY})`,
          borderRadius: `${padding / 2}cqw`,
          padding: `${padding}cqw`,
        }
      : {}),
  }
  return <span style={style}>{children}</span>
}

export default function WatermarkPreview({ settings, logoUrl }: WatermarkPreviewProps) {
  const textSize = WATERMARK_TEXT_SIZE_RATIOS[settings.size] * 100
  const logoSize = WATERMARK_LOGO_SIZE_RATIOS[settings.size] * 100
  const textPadding = textSize * WATERMARK_TEXT_PADDING_RATIO
  const logoPadding = logoSize * WATERMARK_LOGO_PADDING_RATIO

  const textStyle: CSSProperties = {
    display: 'inline-block',
    color: '#ffffff',
    fontFamily: 'Poppins, sans-serif',
    fontSize: `${textSize}cqw`,
    fontWeight: 600,
    lineHeight: 1,
    textShadow: '0 1px 2px rgba(0, 0, 0, 0.35)',
  }

  return (
    <div>
      <div className="mx-auto w-full max-w-[320px] overflow-hidden rounded-xl bg-[#005c4b] shadow-card">
        <div className="relative aspect-square w-full" style={{ containerType: 'inline-size' }}>
          <div className="absolute inset-0 bg-gradient-to-br from-[#d9d0c1] via-[#aa9b86] to-[#6d6152]" aria-hidden />

          {settings.enabled ? (
            <div
              style={{
                position: 'absolute',
                margin: `${WATERMARK_MARGIN_RATIO * 100}cqw`,
                opacity: settings.opacity / 100,
                ...POSITION_STYLES[settings.position],
              }}
            >
              {settings.mode === 'logo' ? (
                contrastBox(
                  settings,
                  logoPadding,
                  logoUrl ? (
                    <img
                      src={logoUrl}
                      alt="Logo da marca d'água"
                      style={{ display: 'block', width: `${logoSize}cqw` }}
                    />
                  ) : (
                    <span
                      style={{
                        display: 'block',
                        width: `${logoSize}cqw`,
                        color: '#ffffff',
                        fontFamily: 'Poppins, sans-serif',
                        fontSize: `${Math.max(textSize * 0.4, 2)}cqw`,
                        fontWeight: 600,
                        lineHeight: 1.4,
                        textAlign: 'center',
                      }}
                    >
                      Logo
                    </span>
                  ),
                )
              ) : (
                contrastBox(
                  settings,
                  textPadding,
                  <span style={textStyle}>{settings.text || '@seuperfil'}</span>,
                )
              )}
            </div>
          ) : null}
        </div>

        <div className="px-3 py-2.5 text-sm leading-snug text-white">
          <p>✨ Manta de Sofá 100% Algodão</p>
          <p className="mt-1">Por R$ 44,99</p>
          <p>Confira a oferta 👇</p>
          <p className="mt-1 break-all text-[#53bdeb]">https://s.shopee.com.br/exemplo</p>
        </div>
      </div>

      <p className="mt-3 text-center text-xs text-muted">
        {settings.enabled ? 'A marca acompanha a imagem quando ela é encaminhada.' : "Marca d'água desligada"}
      </p>
    </div>
  )
}
