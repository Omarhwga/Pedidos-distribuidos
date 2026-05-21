#!/usr/bin/env python3
"""
simulate_failure.py
Simula la caída de un nodo Docker y mide el comportamiento del sistema.

Uso:
    python simulate_failure.py --service node1  [--requests 10] [--pause 15]
    python simulate_failure.py --service node2  --requests 20  --pause 20

Salida: reporte JSON en ./reports/failure_<timestamp>.json
"""
import argparse
import json
import subprocess
import time
import urllib.request
import urllib.error
from datetime import datetime
from pathlib import Path

LB_URL        = "http://localhost:8080"
REPORTS_DIR   = Path("./reports")
REPORTS_DIR.mkdir(exist_ok=True)


def docker_pause(service: str):
    subprocess.run(["docker", "pause", f"pedidos_{service}"], check=True)
    print(f"  ⏸  Contenedor '{service}' pausado.")


def docker_unpause(service: str):
    subprocess.run(["docker", "unpause", f"pedidos_{service}"], check=True)
    print(f"  ▶  Contenedor '{service}' reanudado.")


def make_request(url: str, idx: int) -> dict:
    t0 = time.time()
    try:
        with urllib.request.urlopen(url, timeout=5) as res:
            body        = json.loads(res.read())
            node_header = res.headers.get("X-Node", "unknown")
            return {
                "req":      idx,
                "ok":       True,
                "status":   res.status,
                "nodo":     node_header,
                "latencia": round((time.time() - t0) * 1000, 1),
            }
    except urllib.error.HTTPError as e:
        return {"req": idx, "ok": False, "status": e.code,   "nodo": None, "error": str(e)}
    except Exception as e:
        return {"req": idx, "ok": False, "status": None, "nodo": None, "error": str(e)}


def run_simulation(service: str, n_requests: int, pause_secs: int):
    print(f"\n{'='*55}")
    print(f"  SIMULACIÓN DE FALLO — Nodo: {service.upper()}")
    print(f"  {n_requests} peticiones · pausa {pause_secs}s")
    print(f"{'='*55}\n")

    report = {
        "servicio_pausado": service,
        "timestamp_inicio": datetime.utcnow().isoformat(),
        "configuracion": {"requests": n_requests, "pausa_segundos": pause_secs},
        "fase_normal":     [],
        "fase_fallo":      [],
        "fase_recuperacion": [],
        "resumen": {},
    }

    # ── Fase 1: comportamiento normal ──────────────────────────────────
    print("Fase 1 · Estado normal (5 peticiones baseline)")
    for i in range(1, 6):
        r = make_request(f"{LB_URL}/pedidos", i)
        report["fase_normal"].append(r)
        estado = "✓" if r["ok"] else "✗"
        print(f"  {estado} req #{i:02d} → nodo={r['nodo']} latencia={r.get('latencia','—')}ms")
        time.sleep(0.3)

    # ── Pausa del contenedor (simula caída) ────────────────────────────
    print(f"\nFase 2 · Pausando '{service}'…")
    t_fallo = time.time()
    docker_pause(service)
    print(f"  Enviando {n_requests} peticiones durante el fallo…\n")

    for i in range(1, n_requests + 1):
        r = make_request(f"{LB_URL}/pedidos", i)
        report["fase_fallo"].append(r)
        estado = "✓" if r["ok"] else "✗"
        print(f"  {estado} req #{i:02d} → nodo={r.get('nodo','—')} latencia={r.get('latencia','—')}ms  {r.get('error','')}")
        time.sleep(0.5)

    # ── Espera ─────────────────────────────────────────────────────────
    print(f"\n  Esperando {pause_secs}s antes de reanudar…")
    time.sleep(pause_secs)

    # ── Reanudación ────────────────────────────────────────────────────
    print(f"\nFase 3 · Reanudando '{service}'…")
    docker_unpause(service)
    t_recuperacion = time.time() - t_fallo
    time.sleep(5)   # dar tiempo al health-check de NGINX

    print("  Verificando recuperación (5 peticiones)…")
    for i in range(1, 6):
        r = make_request(f"{LB_URL}/pedidos", i)
        report["fase_recuperacion"].append(r)
        estado = "✓" if r["ok"] else "✗"
        print(f"  {estado} req #{i:02d} → nodo={r['nodo']} latencia={r.get('latencia','—')}ms")
        time.sleep(0.3)

    # ── Resumen ────────────────────────────────────────────────────────
    exitosas = sum(1 for r in report["fase_fallo"] if r["ok"])
    fallidas  = n_requests - exitosas
    disponibilidad = round(exitosas / n_requests * 100, 1)

    report["resumen"] = {
        "tiempo_fallo_total_s": round(t_recuperacion, 1),
        "requests_durante_fallo": n_requests,
        "requests_exitosos":      exitosas,
        "requests_fallidos":      fallidas,
        "disponibilidad_pct":     disponibilidad,
        "nodos_respondieron": list({r["nodo"] for r in report["fase_fallo"] if r["ok"] and r["nodo"]}),
        "resultado": "TOLERANTE A FALLOS ✓" if disponibilidad >= 80 else "FALLO DETECTADO ✗",
    }

    # ── Guardar reporte ────────────────────────────────────────────────
    ts       = datetime.now().strftime("%Y%m%d_%H%M%S")
    out_path = REPORTS_DIR / f"failure_{service}_{ts}.json"
    out_path.write_text(json.dumps(report, indent=2, ensure_ascii=False))

    print(f"\n{'='*55}")
    print(f"  RESULTADO: {report['resumen']['resultado']}")
    print(f"  Disponibilidad: {disponibilidad}%  ({exitosas}/{n_requests} exitosos)")
    print(f"  Reporte guardado: {out_path}")
    print(f"{'='*55}\n")

    return report


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Simulador de fallo de nodo")
    parser.add_argument("--service",  default="node1", choices=["node1","node2"],
                        help="Nodo a pausar")
    parser.add_argument("--requests", type=int, default=10,
                        help="Número de peticiones durante el fallo")
    parser.add_argument("--pause",    type=int, default=15,
                        help="Segundos de pausa antes de reanudar el nodo")
    args = parser.parse_args()

    run_simulation(args.service, args.requests, args.pause)
