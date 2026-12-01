import { shade } from "./look";
import type { AvatarFrame, avatarFit } from "./avatarFit";
import type { Dir } from "./types";

// Stitches and hardware on a common pixel grid. Dots leave the original sprite visible.
function stamp(ctx: CanvasRenderingContext2D, rows: string[], inks: Record<string, string>, x: number, y: number) {
  rows.forEach((row, dy) => {
    for (let dx = 0; dx < row.length; dx++) {
      const ink = inks[row[dx]];
      if (ink) {
        ctx.fillStyle = ink;
        ctx.fillRect(x + dx, y + dy, 1, 1);
      }
    }
  });
}

const clothes = [
  [],
  ["dd.....dd","sdd...dds","ssdd.ddss","ss.h.h.ss","ss.h.h.ss","ss.....ss","ss.....ss","ss.ddd.ss","ss.hhh.ss","ddddddddd"],
  ["hh.....hh","shh...hhs","sssh.hsss","sssscssss","sssscssss","sssshsdhs","sssscssss","sssscssss","sssscssss","ddddddddd"],
  ["hh.....hh","dhh...hhd","ssdh.hdss","ssdh.hdss","ssh...hss","hhd...dhh","ssd...dss","ssd...dss","ccd...dcc","ddd...ddd"],
  ["hh.....hh","shh...hhs","sshd.dhss","sssscssss","sssscssss","sssssshhs","ssssssdds","sssssssss","sssssssss","ddddddddd"],
  ["hs.....sh","sh.....hs","ssh...hss","sssh.hsss","sssscssss","sssscssss","hhdshsdhh","ssdscssss","sssscssss","ddddddddd"],
  ["dh.....hd","dh.....hd","dh.....hd","dchhhhhcd","dsssssssd","dshhhhssd","dsddddssd","dsssssssd","ddsssssdd","ddddddddd"],
  ["hh.....hh","shh...hhs","ssshhhsss","sssssssss","hhhhhhhhh","ddddddddd","sssssssss","hhhhhhhhh","ddddddddd","sssssssss"],
  ["dd.....dd","shd...dhs","sshd.dhss","sssh.hsss","sssscssss","sssscssss","hhdscsshh","sssscssss","ddsscssdd",".ddd.ddd."],
  ["hh.....hh","dhh...hhd","sshd.dhss","hhdh.hdhh","schd.dhcs","ddsd.dsdd","sssd.dsss","sssd.dsss","hhhc.chhh","ddds.sddd"],
  ["hh.....hh","sph...hbs","bpsh.hssp","svsscssvb","ssspcssss","sbsbcssps","ppsvcssbp","svsscsvss","ssbscsbss","ddddddddd"],
];
// Tela reaproveitada para recortar a roupa pelo contorno do corpo.
const cut = document.createElement("canvas");
const cutCtx = cut.getContext("2d")!;

/**
 * Desenha a roupa por cima da camiseta. Com `body` (o quadro do bonequinho), a roupa é
 * recortada pela silhueta do corpo e desenhada na resolução do sprite: sem blocos soltos
 * fora do corpo nem quadrados gigantes no avatar detalhado.
 */
export function paintTop(ctx: CanvasRenderingContext2D, top: number, color: string, dir: Dir, fit: ReturnType<typeof avatarFit>,
  body?: AvatarFrame & { resolution: number }) {
  if (!top || !clothes[top]) return;
  if (body) {
    const k = body.resolution;
    if (cut.width !== 64 * k) cut.width = cut.height = 64 * k;
    cutCtx.setTransform(k, 0, 0, k, 32 * k, -body.y * k);
    cutCtx.globalCompositeOperation = "source-over";
    cutCtx.clearRect(-32, body.y, 64, 64);
    cutCtx.imageSmoothingEnabled = false;
    stampTop(cutCtx, top, color, dir, fit, k > 1 ? 2 : 0);
    cutCtx.setTransform(1, 0, 0, 1, 0, 0);
    cutCtx.globalCompositeOperation = "destination-in";
    cutCtx.drawImage(body.source, body.sx * k, body.sy * k, 64 * k, 64 * k, 0, 0, 64 * k, 64 * k);
    ctx.drawImage(cut, -32, body.y, 64, 64);
    return;
  }
  stampTop(ctx, top, color, dir, fit);
}

// Scale2x (EPX): dobra o desenho arredondando as diagonais, sem borrar a pixel art.
function scale2x(rows: string[]) {
  const at = (x: number, y: number) => rows[Math.max(0, Math.min(rows.length - 1, y))][Math.max(0, Math.min(rows[0].length - 1, x))];
  const out: string[] = [];
  rows.forEach((row, y) => {
    let top = "", bottom = "";
    for (let x = 0; x < row.length; x++) {
      const p = row[x], a = at(x, y - 1), b = at(x + 1, y), c = at(x - 1, y), d = at(x, y + 1);
      top += (c === a && c !== d && a !== b ? a : p) + (a === b && a !== c && b !== d ? b : p);
      bottom += (d === c && d !== b && c !== a ? c : p) + (b === d && b !== a && d !== c ? d : p);
    }
    out.push(top, bottom);
  });
  return out;
}

/** `fine`: quantas vezes refinar com Scale2x (para o avatar detalhado). */
function stampTop(ctx: CanvasRenderingContext2D, top: number, color: string, dir: Dir, fit: ReturnType<typeof avatarFit>, fine = 0) {
  const side = dir === "left" || dir === "right";
  const width = Math.round(fit.chestWidth * (side ? .52 : .67));
  ctx.save();
  ctx.translate(Math.round(fit.chestX - width / 2), Math.round(fit.chestY - 2));
  ctx.scale(width / 9, Math.min(1.55, width / 9));
  let rows = clothes[top];
  if (dir === "up" && top !== 10) rows = rows.map((_, y) => {
    if (top === 7 && y % 3 === 1) return "hhhhhhhhh";
    if (top === 6 && y < 4) return ".dh...hd.";
    if (y === 0 || (top === 1 && y === 3)) return ".hhhhhhh.";
    return y === 9 ? "ddddddddd" : "dsssssssd";
  });
  for (let i = 0; i < fine; i++) rows = scale2x(rows);
  ctx.scale(1 / 2 ** fine, 1 / 2 ** fine);
  stamp(ctx, rows, { s: color, d: shade(color,-37), h: shade(color,42), c: "#d7c79d", p:"#ae6d86", b:"#617c9a", v:"#58786a" }, 0, 0);
  ctx.restore();
}

const headwear: Record<number, string[]> = {
  2: [".....dddddddd....","...dhhhhhsssdd...","..dhsssssssssdd..",".dsssssssdsssssd.",".dddddddddddddddd","...........shhhhdd"],
  3: [".......hh........","......hssh.......",".......dd........","....dhhssshd.....","...dhshshsssd....","..dshshshshssd...",".dshshshshshssd..",".dhhhhhhhhhhssd..",".dddddddddddddd.."],
  4: ["...dd.....dd","..dhhd...dhhd","..dsssd.dsssd","...dsshhhssd.","....ddshsdd..",".....dsdsd...","....dsd.dsd.."],
  7: [".......hhhd","....hhhsddd","..hhhsdd...",".........hh","......hhhsd","....hhsdd.."],
  8: ["........dd.......","......ddsd.......","....dhhhhhssd....","..dhhhsssssssdd..",".dhssssssssssssd.","dssssssssssssssd.",".dddddddddddddd..","...dsssssssssd..."],
  9: ["....ph..ph..ph....","..ph..dd..dd..ph..",".hd............dh.","hd..............dh"],
  10:[".............dh.dh","............dhshsd","...hhhhhhhhhssdsd.",".dhssssssssssdd...","dssssdddddddd.....","ddd..............."],
  11:["....hh....","..hpsshh..","..ssccps..",".hhcccsh..",".pssshh...","...hh....."],
};
export function paintHeadwear(ctx: CanvasRenderingContext2D, hat: number, color: string, dir: Dir) {
  const rows = headwear[hat];
  if (!rows) return;
  const clip = [4,7,11].includes(hat);
  const side = dir === "left" || dir === "right";
  ctx.save();
  ctx.translate(clip ? (side ? -3 : 6) : 0, clip ? -54 : -60);
  ctx.scale(clip ? 1 : (side ? 1.25 : 1.65), 1.25);
  stamp(ctx, rows, { s:color, d:shade(color,-35), h:shade(color,55), c:"#f1bd56", p:"#f6e4cb" }, -Math.floor(rows[0].length/2), 0);
  ctx.restore();
}
