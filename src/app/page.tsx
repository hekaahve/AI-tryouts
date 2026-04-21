"use client";
import React, { useEffect, useRef, useState } from "react";

// Tetris shapes and colors - Finnish Teletext style
const TETROMINOS = [
  { shape: [[1, 1, 1, 1]], color: "bg-cyan-400 border-cyan-300" }, // I - Cyan
  {
    shape: [
      [1, 1],
      [1, 1],
    ],
    color: "bg-yellow-300 border-yellow-200",
  }, // O - Yellow
  {
    shape: [
      [0, 1, 0],
      [1, 1, 1],
    ],
    color: "bg-magenta-500 border-magenta-400",
  }, // T - Magenta
  {
    shape: [
      [1, 1, 0],
      [0, 1, 1],
    ],
    color: "bg-green-400 border-green-300",
  }, // S - Green
  {
    shape: [
      [0, 1, 1],
      [1, 1, 0],
    ],
    color: "bg-red-500 border-red-400",
  }, // Z - Red
  {
    shape: [
      [1, 0, 0],
      [1, 1, 1],
    ],
    color: "bg-blue-500 border-blue-400",
  }, // J - Blue
  {
    shape: [
      [0, 0, 1],
      [1, 1, 1],
    ],
    color: "bg-orange-500 border-orange-400",
  }, // L - Orange
];

const ROWS = 20;
const COLS = 10;

type Board = number[][];
type Tetromino = {
  shape: number[][];
  color: string;
  pos: { x: number; y: number };
};
type Position = { x: number; y: number };

/**
 * Luo satunnaisen Tetromino-palan ja asettaa sen aloituspositioon pelin yläreunaan keskelle
 * @returns Uusi Tetromino objekti satunnaisella muodolla ja väri-indeksillä
 */
function randomTetromino(): Tetromino {
  const idx = Math.floor(Math.random() * TETROMINOS.length);
  return { ...TETROMINOS[idx], pos: { x: Math.floor(COLS / 2) - 2, y: 0 } };
}

/**
 * Tarkistaa, ovatko Tetromino ja pelilauta törmänneet toisiinsa tai pelialueeseen
 * Kunnioittaa pelilaudan rajoja ja jo sijoitettuja palikoita
 * @param board - Pelilauta 2D-taulukko
 * @param tetromino - Tarkistettava Tetromino-pala
 * @param pos - Tetromino-palan maailman koordinaatit
 * @returns true jos törmäys on tapahtunut, false muutoin
 */
function checkCollision(
  board: Board,
  tetromino: Tetromino,
  pos: Position,
): boolean {
  for (let y = 0; y < tetromino.shape.length; y++) {
    for (let x = 0; x < tetromino.shape[y].length; x++) {
      if (
        tetromino.shape[y][x] &&
        (board[y + pos.y] && board[y + pos.y][x + pos.x]) !== 0
      ) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Kiertää 2D-matriisia 90 astetta myötäpäivään
 * Käytetään Tetromino-palojen rotaatioon
 * @param matrix - Kierrettävä matriisi
 * @returns Kierretty matriisi
 */
function rotate(matrix: number[][]): number[][] {
  return matrix[0].map((_: number, i: number) =>
    matrix.map((row: number[]) => row[i]).reverse(),
  );
}

/**
 * Pääasiallinen Tetris-pelin komponentti
 * Hallinnoi pelilogiikkaa, käyttäjän syötteitä ja pelilaudan päivityksiä
 * Käyttää React-hookeja tilahallinnan ja sivuvaikutusten hoitamiseen
 */
function Tetris() {
  const [board, setBoard] = useState<Board>(
    Array.from({ length: ROWS }, () => Array(COLS).fill(0)),
  );
  const [tetromino, setTetromino] = useState<Tetromino>(randomTetromino());
  const [next, setNext] = useState<Tetromino>(randomTetromino());
  const [score, setScore] = useState<number>(0);
  const [highScore, setHighScore] = useState<number>(0);
  const [gameOver, setGameOver] = useState<boolean>(false);
  const [intervalMs, setIntervalMs] = useState<number>(500);
  const requestRef = useRef<number | null>(null);

  /**
   * Liitää Tetromino-palan pelilautaan merkitsemällä sen paikat värillä
   * @param board - Kohdepelin lauta
   * @param tetromino - Liitettävä pala
   * @param pos - Palan sijainti pelilaudalla
   * @param colorIdx - Värin indeksi TETROMINOS-taulukossa
   * @returns Uusi lauta palan kanssa liitettynä
   */
  function merge(
    board: Board,
    tetromino: Tetromino,
    pos: Position,
    colorIdx: number,
  ): Board {
    const newBoard = board.map((row: number[]) => [...row]);
    for (let y = 0; y < tetromino.shape.length; y++) {
      for (let x = 0; x < tetromino.shape[y].length; x++) {
        if (tetromino.shape[y][x]) {
          newBoard[y + pos.y][x + pos.x] = colorIdx;
        }
      }
    }
    return newBoard;
  }

  /**
   * Poistaa täydet rivit pelilaudalta ja siirtää yläpuoliset rivit alaspäin
   * Lisää tyhjät rivit ylälaitaan poistettujen rivien tilalle
   * @param board - Tarkistettava pelilauta
   * @returns Objekti uudella laudalla ja poistettujen rivien lukumäärällä
   */
  function clearLines(board: Board): { newBoard: Board; cleared: number } {
    let cleared = 0;
    const newBoard = board.filter((row: number[]) => {
      if (row.every((cell: number) => cell !== 0)) {
        cleared++;
        return false;
      }
      return true;
    });
    while (newBoard.length < ROWS) newBoard.unshift(Array(COLS).fill(0));
    return { newBoard, cleared };
  }

  /**
   * Lataa huippupisteet localStorage:stä
   */
  useEffect(() => {
    const saved = localStorage.getItem("tetrisHighScore");
    if (saved) setHighScore(parseInt(saved, 10));
  }, []);

  /**
   * Pelin pääsilmukka - pudottaa Tetromino-palaa säännöllisin väliajoin
   * Väliajka pienenee pistemäärän kasvaessa, mikä vaikeuttaa peliä
   */
  // Game loop
  useEffect(() => {
    if (gameOver) return;
    const handle = setInterval(() => {
      move(0, 1);
    }, intervalMs);
    return () => clearInterval(handle);
    // eslint-disable-next-line
  }, [tetromino, intervalMs, gameOver]);

  /**
   * Näppäinkuuntelijat pelaajan kontrollille
   * Vasemmalla/oikealla - liikkuminen, alas - nopea pudotus
   * Ylös - kierto, välilyönti - välitön pudotus pohjalle
   */
  // Keyboard controls
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (gameOver) return;
      if (e.key === "ArrowLeft") move(-1, 0);
      if (e.key === "ArrowRight") move(1, 0);
      if (e.key === "ArrowDown") move(0, 1);
      if (e.key === "ArrowUp") rotateTetromino();
      if (e.key === " ") hardDrop();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line
  }, [tetromino, board, gameOver]);

  /**
   * Liikuttaa Tetromino-palaa vaakasuunnassa tai pystysuunnassa
   * Palaa jää paikalleen törmäyksen yhteydessä pystysuunnassa
   * Törmäyksen jälkeen seuraava pala otetaan käyttöön
   * @param dx - Vaakaliike (negatiivinen=vasen, positiivinen=oikea)
   * @param dy - Pystyliike (positiivinen=alas)
   */
  function move(dx: number, dy: number) {
    const newPos = { x: tetromino.pos.x + dx, y: tetromino.pos.y + dy };
    if (!checkCollision(board, tetromino, newPos)) {
      setTetromino({ ...tetromino, pos: newPos });
    } else if (dy === 1) {
      // Lock piece
      const colorIdx =
        TETROMINOS.findIndex((t) => t.color === tetromino.color) + 1;
      const merged = merge(board, tetromino, tetromino.pos, colorIdx);
      const { newBoard, cleared } = clearLines(merged);
      setScore((s) => s + cleared * 100);
      setBoard(newBoard);
      // New tetromino
      if (checkCollision(newBoard, next, next.pos)) {
        // Update high score if current score is higher
        if (score + cleared * 100 > highScore) {
          setHighScore(score + cleared * 100);
          localStorage.setItem(
            "tetrisHighScore",
            (score + cleared * 100).toString(),
          );
        }
        setGameOver(true);
      } else {
        setTetromino({ ...next, pos: { x: Math.floor(COLS / 2) - 2, y: 0 } });
        setNext(randomTetromino());
        setIntervalMs(
          Math.max(100, 500 - Math.floor((score + cleared * 100) / 500) * 30),
        );
      }
    }
  }

  /**
   * Kiertää nykyistä Tetromino-palaa 90 astetta myötäpäivään
   * Kierto epäonnistuu, jos uusi asento aiheuttaisi törmäyksen
   */
  function rotateTetromino() {
    const rotated = { ...tetromino, shape: rotate(tetromino.shape) };
    if (!checkCollision(board, rotated, tetromino.pos)) {
      setTetromino(rotated);
    }
  }

  /**
   * Pudottaa Tetromino-palan välittömästi pelilaudan pohjalle
   * Simuloi pelaajan painaneen nuoli-alas-näppäintä kunnes pala pysähtyy
   */
  function hardDrop() {
    let dropPos = { ...tetromino.pos };
    while (
      !checkCollision(board, tetromino, { x: dropPos.x, y: dropPos.y + 1 })
    ) {
      dropPos.y++;
    }
    setTetromino({ ...tetromino, pos: dropPos });
    move(0, 1); // Lock
  }

  /**
   * Nollaa pelin - tyhjentää laudan, asettaa pisteet nollaksi ja noutaa uudet palit
   */
  function restart() {
    setBoard(Array.from({ length: ROWS }, () => Array(COLS).fill(0)));
    setTetromino(randomTetromino());
    setNext(randomTetromino());
    setScore(0);
    setGameOver(false);
    setIntervalMs(500);
  }

  // Draw board with current tetromino
  const displayBoard = board.map((row) => [...row]);
  for (let y = 0; y < tetromino.shape.length; y++) {
    for (let x = 0; x < tetromino.shape[y].length; x++) {
      if (tetromino.shape[y][x]) {
        const boardY = y + tetromino.pos.y;
        const boardX = x + tetromino.pos.x;
        if (boardY >= 0 && boardY < ROWS && boardX >= 0 && boardX < COLS) {
          displayBoard[boardY][boardX] =
            TETROMINOS.findIndex((t) => t.color === tetromino.color) + 1;
        }
      }
    }
  }

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-black font-mono">
      <div className="mb-6 p-4 bg-cyan-300 text-black border-4 border-cyan-400">
        <h1 className="text-5xl font-bold tracking-wider">TETRIS</h1>
      </div>
      <div className="flex gap-12">
        {/* Game Board */}
        <div className="p-1 bg-black border-4 border-cyan-400">
          <div
            className="grid gap-px"
            style={{
              gridTemplateRows: `repeat(${ROWS}, 1.25rem)`,
              gridTemplateColumns: `repeat(${COLS}, 1.25rem)`,
              backgroundColor: "#001a1a",
            }}
          >
            {displayBoard.flat().map((cell, i) => (
              <div
                key={i}
                className={`w-5 h-5 border-2 ${cell ? TETROMINOS[cell - 1].color : "bg-black border-gray-700"} transition-all`}
              />
            ))}
          </div>
        </div>
        {/* Sidebar */}
        <div className="flex flex-col gap-8 items-center justify-start">
          <div
            className="p-3 bg-black border-4"
            style={{ borderColor: "#ff00ff" }}
          >
            <div
              className="text-lg font-bold mb-3 text-center"
              style={{ color: "#ff00ff" }}
            >
              NEXT
            </div>
            <div
              className="grid gap-px"
              style={{
                gridTemplateRows: `repeat(${next.shape.length}, 1.25rem)`,
                gridTemplateColumns: `repeat(${next.shape[0].length}, 1.25rem)`,
                backgroundColor: "#001a1a",
              }}
            >
              {next.shape.flat().map((cell, i) => (
                <div
                  key={i}
                  className={`w-5 h-5 border-2 ${cell ? next.color : "bg-black border-gray-700"}`}
                />
              ))}
            </div>
          </div>
          <div className="p-4 bg-black border-4 border-yellow-300 text-yellow-300 text-2xl font-bold text-center">
            <div className="text-sm mb-2" style={{ color: "#ffff00" }}>
              SCORE
            </div>
            <div>{score.toString().padStart(6, "0")}</div>
          </div>
          <div className="p-4 bg-black border-4 border-green-300 text-green-300 text-lg font-bold text-center">
            <div className="text-sm mb-2" style={{ color: "#00ff00" }}>
              HIGH SCORE
            </div>
            <div>{highScore.toString().padStart(6, "0")}</div>
          </div>
          {gameOver && (
            <div className="flex flex-col items-center gap-3 p-4 bg-black border-4 border-red-500">
              <div className="text-2xl font-bold text-red-500 tracking-wider">
                GAME OVER
              </div>
              <button
                className="mt-2 px-6 py-2 bg-red-500 text-black font-bold border-2 border-red-600 text-lg hover:bg-red-400 transition"
                onClick={restart}
              >
                RESTART
              </button>
            </div>
          )}
        </div>
      </div>
      <div className="mt-10 p-4 bg-black border-4 border-white text-white text-sm font-mono text-center">
        <div className="mb-2 text-cyan-300">CONTROLS</div>
        <div>← → ↓ MOVE | ↑ ROTATE | SPACE DROP</div>
      </div>
    </div>
  );
}

export default function Home() {
  return <Tetris />;
}
