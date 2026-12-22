#!/usr/bin/env python3
"""Релей заявок: ntfy -> VK. Запускается GitHub Actions, токен лежит в секретах репозитория."""
import base64, json, os, ssl, sys, time, urllib.request, urllib.error
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

TOPIC = os.environ.get("NTFY_TOPIC", "goncharov-leads-7f3a")
NTFY = f"https://ntfy.sh/{TOPIC}"
VK_TOKEN = os.environ.get("VK_TOKEN", "")
GROUP_ID = os.environ.get("VK_GROUP_ID", "-243841883")
ADMIN_PEER = os.environ.get("VK_ADMIN_PEER_ID", "14869190")
PRIV_B64 = os.environ.get("LEAD_RSA_PRIVATE_B64", "")
STATE = "relay_state.json"

ctx = ssl.create_default_context()

def http_json(url, data=None, headers=None, method=None, timeout=25):
    req = urllib.request.Request(url, data=data, method=method,
                                 headers=headers or {"User-Agent": "relay/1.0"})
    with urllib.request.urlopen(req, timeout=timeout, context=ctx) as r:
        return r.status, r.read().decode("utf-8", "replace")

def load_state():
    try:
        return json.load(open(STATE))
    except Exception:
        return {"last_id": "", "phones": []}

def save_state(st):
    json.dump(st, open(STATE, "w"), ensure_ascii=False, indent=1)

def extract_blob(body_txt):
    """Достаёт зашифрованный блоб из сообщения ntfy.

    Форматы:
      1) прямая отправка: {"c": "...", "k": "...", "n": "...", "t": ""}
      2) через FormSubmit: {"form_data": "{...json с полем blob...}"}
    """
    raw = body_txt
    try:
        outer = json.loads(body_txt)
    except Exception:
        outer = None
    if isinstance(outer, dict) and "form_data" in outer:
        fd = outer["form_data"]
        if isinstance(fd, str):
            try:
                fd = json.loads(fd)
            except Exception:
                fd = {}
        if isinstance(fd, dict):
            blob = fd.get("blob")
            if isinstance(blob, str):
                try:
                    return json.loads(blob)
                except Exception:
                    return None
            if isinstance(blob, dict):
                return blob
            return None
    if isinstance(outer, dict) and "c" in outer and "k" in outer:
        return outer
    return None


def decrypt_blob(blob_json):
    blob = json.loads(blob_json)
    key = serialization.load_pem_private_key(base64.b64decode(PRIV_B64), password=None)
    aes_key = key.decrypt(base64.b64decode(blob["k"]),
                          padding.OAEP(mgf=padding.MGF1(hashes.SHA256()),
                                       algorithm=hashes.SHA256(), label=None))
    plain = AESGCM(aes_key).decrypt(base64.b64decode(blob["n"]),
                                    base64.b64decode(blob["c"]), blob.get("t", "").encode())
    return json.loads(plain.decode("utf-8"))

def vk(method, params):
    params = dict(params); params["access_token"] = VK_TOKEN; params["v"] = "5.131"
    url = "https://api.vk.com/method/" + method
    body = urllib.parse.urlencode(params).encode()
    req = urllib.request.Request(url, data=body, method="POST",
                                 headers={"Content-Type": "application/x-www-form-urlencoded",
                                          "User-Agent": "relay/1.0"})
    with urllib.request.urlopen(req, timeout=25, context=ctx) as r:
        return json.loads(r.read().decode())

def fmt(p):
    return "\n".join([
        "Заявка с калькулятора (GitHub-релей)",
        "Имя: " + (p.get("name") or "-"),
        "Телефон: " + (p.get("phone") or "-"),
        "Тип мебели: " + (p.get("category") or "-"),
        "Размеры: " + (p.get("sizes") or "-"),
        "Материал фасадов: " + (p.get("material") or "-"),
        "Столешница: " + (p.get("countertop") or "-") +
        (", длина " + str(p.get("countertop_len")) + " мм" if p.get("countertop_len") else ""),
        "Опции: " + (", ".join(p.get("options") or []) or "нет"),
        "Итого: " + str(p.get("total") or 0) + " ₽, предоплата 70%: " + str(p.get("prepay") or 0) + " ₽",
        "План заказа: " + (p.get("plan") or "-"),
        "Комментарий: " + (p.get("comment") or "-"),
        "Источник: " + (p.get("utm_source") or "-"),
    ])

def main():
    st = load_state()
    url = NTFY + "/json?poll=1" + ("&since=" + st["last_id"] if st.get("last_id") else "")
    status, body = http_json(url)
    lines = [l for l in body.splitlines() if l.strip()]
    sent = 0
    msgs = []
    for line in lines:
        try:
            msg = json.loads(line)
        except Exception:
            continue
        if msg.get("event") != "message":
            continue
        msgs.append(msg)
    for msg in msgs:
        body_txt = msg.get("message", "")
        if not body_txt or len(body_txt) > 4000:
            st["last_id"] = msg.get("id", st.get("last_id", ""))
            continue
        blob = extract_blob(body_txt)
        if not blob:
            st["last_id"] = msg.get("id", st.get("last_id", ""))
            continue
        try:
            p = decrypt_blob(json.dumps(blob))
        except Exception as e:
            print("skip (decrypt):", e)
            continue
        st["last_id"] = msg.get("id", st.get("last_id", ""))
        phone = (p.get("phone") or "").strip()
        if phone and phone in st["phones"]:
            continue
        text = fmt(p)
        try:
            r = vk("messages.send", {"peer_id": ADMIN_PEER,
                                     "message": text,
                                     "random_id": int(time.time() * 1000) % 2_000_000_000})
            print("messages.send:", str(r)[:200])
            if r.get("error"): continue
            try:
                w = vk("wall.post", {"owner_id": GROUP_ID, "message": text})
                print("wall.post:", str(w)[:200])
            except Exception as e:
                print("wall failed:", e)
            sent += 1
            if phone: st["phones"] = (st["phones"] + [phone])[-50:]
        except Exception as e:
            print("send failed:", e)
    save_state(st)
    print("sent:", sent)

if __name__ == "__main__":
    import urllib.parse
    main()
