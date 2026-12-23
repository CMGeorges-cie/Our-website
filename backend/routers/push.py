"""Notifications push (Web Push) pour l'app mobile admin.

Le téléphone de l'admin s'abonne via le service worker (/m-sw.js); chaque
notification interne créée par create_notification (server.py) est aussi
envoyée en push aux abonnements actifs. Les clés VAPID vivent dans
l'environnement du serveur (VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY,
VAPID_SUBJECT). Sans clés, tout le module est inerte (aucune erreur).
"""
from __future__ import annotations

import asyncio
import json
import logging
import os
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

logger = logging.getLogger(__name__)


class PushKeys(BaseModel):
    p256dh: str
    auth: str


class PushSubscriptionIn(BaseModel):
    endpoint: str
    keys: PushKeys


class PushUnsubscribeIn(BaseModel):
    endpoint: str


def _vapid() -> Optional[tuple[str, str, str]]:
    pub = os.environ.get("VAPID_PUBLIC_KEY", "").strip()
    priv = os.environ.get("VAPID_PRIVATE_KEY", "").strip()
    subject = os.environ.get("VAPID_SUBJECT", "mailto:cmgeorges.cie@gmail.com").strip()
    if not pub or not priv:
        return None
    return pub, priv, subject


async def send_push_for_notification(db, title: str, body: str, url: str = "/m/notifications") -> None:
    """Envoie un push à tous les abonnements admin. Ne lève jamais."""
    try:
        cfg = _vapid()
        if not cfg:
            return
        _, priv, subject = cfg
        subs = await db.push_subscriptions.find({}, {"_id": 0}).to_list(200)
        if not subs:
            return
        from pywebpush import WebPushException, webpush  # import paresseux

        payload = json.dumps({"title": title, "body": body or "", "url": url, "icon": "/m-icon-192.png"})
        dead: list[str] = []

        def _send(sub: dict) -> None:
            try:
                webpush(
                    subscription_info={"endpoint": sub["endpoint"], "keys": sub["keys"]},
                    data=payload,
                    vapid_private_key=priv,
                    vapid_claims={"sub": subject},
                    timeout=10,
                )
            except WebPushException as e:
                status = getattr(getattr(e, "response", None), "status_code", None)
                if status in (404, 410):
                    dead.append(sub["endpoint"])
                else:
                    logger.warning("push send failed (%s): %s", status, e)
            except Exception as e:  # noqa: BLE001
                logger.warning("push send error: %s", e)

        await asyncio.gather(*(asyncio.to_thread(_send, s) for s in subs))
        for endpoint in dead:
            await db.push_subscriptions.delete_one({"endpoint": endpoint})
    except Exception as e:  # noqa: BLE001
        logger.warning("push dispatch error: %s", e)


def build_push_router(db, get_current_user, require_admin, create_audit_log) -> APIRouter:
    router = APIRouter()

    @router.get("/admin/push/vapid-public-key")
    async def vapid_public_key(user: dict = Depends(require_admin)):
        cfg = _vapid()
        if not cfg:
            raise HTTPException(status_code=503, detail="Notifications push non configurées sur le serveur")
        return {"public_key": cfg[0]}

    @router.post("/admin/push/subscribe")
    async def subscribe(body: PushSubscriptionIn, user: dict = Depends(require_admin)):
        await db.push_subscriptions.update_one(
            {"endpoint": body.endpoint},
            {"$set": {
                "endpoint": body.endpoint,
                "keys": body.keys.model_dump(),
                "user_id": user["id"],
                "updated_at": datetime.now(timezone.utc).isoformat(),
            }},
            upsert=True,
        )
        return {"subscribed": True}

    @router.delete("/admin/push/subscribe")
    async def unsubscribe(body: PushUnsubscribeIn, user: dict = Depends(require_admin)):
        await db.push_subscriptions.delete_one({"endpoint": body.endpoint, "user_id": user["id"]})
        return {"subscribed": False}

    return router
