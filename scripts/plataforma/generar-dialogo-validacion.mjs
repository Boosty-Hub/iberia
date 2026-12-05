// El diálogo de prueba (ficticio) de probar-validacion-procesada.mjs: Sebastián valida, Paola es la dueña del proceso.
// node --env-file=.env.local scripts/plataforma/generar-dialogo-validacion.mjs  →  capturas/validacion-procesada/dialogo.wav (~240 s)
// Pide AZURE_SPEECH_KEY y AZURE_SPEECH_REGION. Si cambia el diálogo, cambian las comprobaciones de la prueba.
import fs from 'node:fs'
const V = 'es-VE-SebastianNeural', D = 'es-VE-PaolaNeural'
const L = [
  [V, 'Buenos días. Vamos a validar el recorrido del estudio de mercado trimestral. Yo leo cada paso y tú me dices si así es como debe funcionar.'],
  [D, 'Perfecto, arranquemos.'],
  [V, 'El primer paso dice que el Director de Comercialización coordina la reunión con el Gerente Nacional de Ventas, el Gerente de Planta y el Gerente de Gestión de la Calidad. ¿Se queda así?'],
  [D, 'Sí, pero falta alguien. A esa reunión tiene que entrar también el Jefe de Trade Marketing, porque él trae lo que pasa en el piso de ventas. Entonces el paso debe decir que coordina la reunión con el Gerente Nacional de Ventas, el Gerente de Planta, el Gerente de Gestión de la Calidad y el Jefe de Trade Marketing.'],
  [V, 'Anotado. El segundo paso: el Director de Comercialización elabora la minuta de la reunión trimestral y registra los posibles cambios o mejoras al producto.'],
  [D, 'Eso cambió. La minuta ya no la hace el Director. La elabora el Gerente Nacional de Ventas, que es quien lleva el seguimiento de los acuerdos.'],
  [V, 'Entendido, la minuta pasa al Gerente Nacional de Ventas. ¿Y después de la minuta qué pasa?'],
  [D, 'Ahí falta un paso. Después de elaborar la minuta, el Director de Comercialización la revisa y la aprueba antes de que salga hacia Calidad. Hoy eso se hace pero no está escrito.'],
  [V, 'Bien, agregamos ese paso: el Director de Comercialización revisa y aprueba la minuta. El tercer paso dice que, con la información recibida, el Gerente de Gestión de la Calidad elabora la solicitud de diseño y desarrollo de nuevos productos.'],
  [D, 'Ese se confirma tal cual.'],
  [V, 'Antes de seguir: si el Director no aprueba la minuta, ¿qué pasa?'],
  [D, 'Ahí hay una decisión. Después de que el Director la revisa, si la aprueba, la minuta pasa a Calidad para la solicitud de diseño. Si no la aprueba, vuelve al Gerente Nacional de Ventas para que la corrija.'],
  [V, 'Entendido. ¿En la reunión se usa algún documento además del informe trimestral?'],
  [D, 'Sí. En la reunión se consulta la Solicitud de Diseño y Desarrollo de Nuevos Productos de los trimestres anteriores, para ver en qué quedaron. Ese documento se consulta en ese primer paso, el de la reunión.'],
  [V, 'Bien. Y el procedimiento de determinación de los requisitos del producto todavía dice que la minuta la elabora el Gerente de Comercialización.'],
  [D, 'Hay que corregirlo también ahí. En el procedimiento, la minuta la elabora el Gerente Nacional de Ventas, y el Director de Comercialización la revisa y la aprueba.'],
  [V, 'Ahora, en la caracterización, el objetivo todavía tiene el texto del borrador de dos mil doce. ¿Cómo debería decir?'],
  [D, 'Debería decir: definir qué productos ofrece Industrias Iberia y con qué requisitos, a partir de los estudios de mercado y de la voz del cliente, para que la oferta responda a lo que pide el mercado.'],
  [V, 'Muy bien. ¿Algún indicador que debamos agregar?'],
  [D, 'Sí. Agreguemos el porcentaje de solicitudes de nuevos productos aprobadas, con una meta de setenta por ciento, medido cada trimestre.'],
  [V, '¿Y las entradas del proceso?'],
  [D, 'A las entradas hay que agregar el reporte de sell out de los distribuidores, que llega todos los meses.'],
  [V, 'Perfecto. ¿Queda algo pendiente?'],
  [D, 'Queda pendiente confirmar con Planta quién recibe la solicitud de diseño cuando Calidad la envía. Eso lo veo yo con el Gerente de Planta la semana que viene.'],
  [V, 'Listo. Cerramos aquí. Gracias.'],
]
const region = process.env.AZURE_SPEECH_REGION, clave = process.env.AZURE_SPEECH_KEY
const pcm = []
const silencio = (ms) => Buffer.alloc(Math.round(16000 * ms / 1000) * 2)
pcm.push(silencio(1500))
for (const [voz, texto] of L) {
  const ssml = `<speak version="1.0" xml:lang="es-VE"><voice name="${voz}"><prosody rate="+5%">${texto}</prosody></voice></speak>`
  const r = await fetch(`https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`, { method: 'POST', headers: { 'Ocp-Apim-Subscription-Key': clave, 'Content-Type': 'application/ssml+xml', 'X-Microsoft-OutputFormat': 'raw-16khz-16bit-mono-pcm', 'User-Agent': 'iberia-pruebas' }, body: ssml })
  if (!r.ok) throw new Error(`${r.status} ${await r.text()}`)
  pcm.push(Buffer.from(await r.arrayBuffer()), silencio(900))
}
pcm.push(silencio(3000))
const datos = Buffer.concat(pcm)
const h = Buffer.alloc(44)
h.write('RIFF', 0); h.writeUInt32LE(36 + datos.length, 4); h.write('WAVE', 8); h.write('fmt ', 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(16000, 24); h.writeUInt32LE(32000, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(datos.length, 40)
fs.mkdirSync('capturas/validacion-procesada', { recursive: true })
fs.writeFileSync('capturas/validacion-procesada/dialogo.wav', Buffer.concat([h, datos]))
console.log('segundos', (datos.length / 32000).toFixed(1))
