'use client'

import { useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { ScanLine, Loader2, ImageUp } from 'lucide-react'
import { toast } from 'sonner'
import { extractStats } from '@/lib/ocr'

/**
 * OcrScan — upload or drop a stats screenshot, OCR it in the browser
 * (tesseract.js, no server/API key) and pass the recognized fields up.
 */
export default function OcrScan({ onExtract }) {
  const inputRef = useRef(null)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(0)
  const [dragging, setDragging] = useState(false)

  async function handleFile(file) {
    if (!file || busy) return
    if (!file.type.startsWith('image/')) { toast.error('Please upload an image'); return }
    setBusy(true)
    setProgress(0)
    try {
      const { createWorker } = await import('tesseract.js')
      const worker = await createWorker('eng', 1, {
        logger: (m) => { if (m.status === 'recognizing text') setProgress(Math.round(m.progress * 100)) },
      })
      try {
        const { data } = await worker.recognize(file)
        const fields = extractStats(data.text || '')
        const count = Object.keys(fields).length
        if (count === 0) {
          toast.error('No stats recognized in this screenshot — enter values manually')
        } else {
          toast.success(`${count} value${count > 1 ? 's' : ''} extracted — review below before saving`)
          onExtract?.(fields)
        }
      } finally {
        await worker.terminate()
      }
    } catch (e) {
      toast.error('OCR failed: ' + e.message)
    } finally {
      setBusy(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => { e.preventDefault(); setDragging(false); handleFile(e.dataTransfer.files?.[0]) }}
      className={`rounded-lg border border-dashed p-4 flex flex-col sm:flex-row items-center gap-4 transition
        ${dragging ? 'border-cyan-400 bg-cyan-500/10' : 'border-zinc-700 bg-zinc-950/50'}`}
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => handleFile(e.target.files?.[0])}
      />
      <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-pink-500/20 to-cyan-500/20 flex items-center justify-center shrink-0">
        <ScanLine className="w-5 h-5 text-cyan-400" />
      </div>
      <div className="flex-1 text-center sm:text-left">
        <div className="font-semibold text-sm">Scan a stats screenshot <span className="text-xs text-cyan-400">(beta)</span></div>
        <div className="text-xs text-zinc-500">Drop an image here — values are read in your browser and pre-fill the form. Nothing is uploaded.</div>
      </div>
      <Button
        variant="outline"
        onClick={() => inputRef.current?.click()}
        disabled={busy}
        className="border-zinc-700 shrink-0"
      >
        {busy
          ? (<><Loader2 className="w-4 h-4 mr-2 animate-spin" />{progress > 0 ? `Reading… ${progress}%` : 'Loading OCR…'}</>)
          : (<><ImageUp className="w-4 h-4 mr-2" />Upload screenshot</>)}
      </Button>
    </div>
  )
}
