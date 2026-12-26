# Super Rafa

Platform 2.5D nel browser, realizzato con Three.js. Rafa, omino pelato, deve raccogliere monetine e raggiungere la bandiera prima che scada il tempo. Dieci livelli.

## Avvio

Doppio click su `index.html`. Serve la connessione a internet, perché Three.js viene scaricato da jsDelivr.

## Comandi

| Azione | Tastiera | Smartphone / tablet |
| --- | --- | --- |
| Muoversi | ← → oppure A D | ◀ ▶ |
| Correre | Shift | » (si attiva e disattiva) |
| Saltare (tieni premuto per saltare più in alto) | Spazio, W, ↑ | ▲ |
| Sparare (dopo aver raccolto la pistola) | X, J | 💧 |
| Pausa | P, Esc | ⏸ |

## Regole

- 3 vite per partita (massimo 5 con i cuori, uno per livello).
- Ogni livello superato resta selezionabile dal menu.
- Stelle: 1 per finire, 2 con metà delle monete, 3 con tutte.
- Record salvati nel browser.

## Animali

| Animale | Comportamento | Salto sopra | Acqua |
| --- | --- | --- | --- |
| Lupo | cammina avanti e indietro | eliminato | eliminato |
| Aquila | avverte e picchia | pericolosa | eliminata |
| Gatto | soffia e balza | scappa | scappa |
| Maialino | carica quando ti vede | scappa | scappa |
| Pecora | ferma a brucare, innocua | rimbalzo (anche premendo salto accanto) | resta: la lana si gonfia e rimbalza di più |
| Mucca | innocua ma ingombrante | ci si sale sopra | resta: trotta via |

## Livelli

| # | Nome | Secondi | Novità |
| --- | --- | --- | --- |
| 1 | Il Prato | 30 | lupi, aquile, pistola ad acqua |
| 2 | Le Montagne | 35 | buchi larghi |
| 3 | La Fattoria | 40 | pecore, mucche, maialini, fango |
| 4 | I Tetti di Notte | 45 | gatti, buio, vita extra |
| 5 | Il Ghiacciaio | 45 | ghiaccio scivoloso, cristalli appuntiti |
| 6 | Il Molo Traballante | 45 | assi che crollano |
| 7 | Il Deserto Ventoso | 50 | vento contrario, cactus |
| 8 | Il Regno delle Nuvole | 55 | nuvole mobili |
| 9 | Il Vulcano | 60 | lava e tutto il resto |
| 10 | La Mucca sulla Luna | 60 | bassa gravità, mucche che saltano |

## Aggiungere un livello

1. Copia un file in `js/levels/`, cambia `id`, `name` e la mappa.
2. Aggiungi la riga `<script>` in `index.html`, nell'ordine di gioco.
3. Esegui `node --test`: controlla che il livello sia completabile con margine sul tempo.

Ogni mappa è un elenco di segmenti affiancati da sinistra a destra, di 12 righe ciascuno.

| Carattere | Significato |
| --- | --- |
| `.` | vuoto |
| `#` `i` `m` | terreno, ghiaccio, fango |
| `B` `?` `-` | mattoni, blocco con moneta, piattaforma |
| `C` `X` | asse fragile, spine o cactus |
| `>` `^` | piattaforma mobile orizzontale, verticale |
| `o` `G` `H` | moneta, pistola ad acqua, cuore |
| `W` `E` `K` `O` `S` `V` | lupo, aquila, gatto, maialino, pecora, mucca |
| `P` `F` | partenza, traguardo |

Opzioni del livello: `theme` (vedi `js/themes.js`), `time`, `hint`, `wolfSpeed`, `wind`, `gravityScale`, `cowsHop`.

I valori di gioco (velocità, salti, rimbalzi, munizioni) sono in `js/config.js`.

## Test

```
node --test
```

Richiede Node.js, solo per i test.
