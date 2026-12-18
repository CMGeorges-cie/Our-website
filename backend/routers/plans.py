"""Plans — outil « Faire un plan » de l'admin.

Types de plans :
  - « porte » (v1) : porte seule, pentures et centre de poignée;
  - « salle » (v2) : pièce (longueur × largeur × hauteur de plafond) avec
    ouvertures (portes et fenêtres) placées sur les murs nord/sud/est/ouest.
    Les données propres à la pièce vivent dans le champ libre `room`
    (saisies brutes + pouces décimaux + ouvertures en JSON), ce qui garde
    la compatibilité avec les plans « porte » déjà enregistrés;
  - v3 : symboles électricité/plomberie dans `room.symbols` et lignes de
    soumission dans `quote_lines`. Les deux champs sont optionnels avec
    valeur par défaut vide : les plans déjà enregistrés (sans ces champs)
    restent valides tels quels.

Suit le même pattern que routers/agenda.py : un builder qui reçoit la base
Mongo et le helper d'authentification existants, et expose ses routes sous
/api/v1/admin/plans (le routeur est inclus dans v1_router par server.py).

Les mesures sont conservées en double :
  - la saisie brute de Camsley (ex. « 74 3/8 »), telle qu'il l'a écrite;
  - la valeur décimale en pouces, calculée par le frontend, pour le dessin.

Collection Mongo : `plans` (créée à la première insertion, aucun modèle
partagé à modifier dans models/__init__.py).
"""
from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import List, Literal, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field


class HingeMeasure(BaseModel):
    """Une penture : distance depuis le haut ou le bas de la porte."""

    reference: Literal["top", "bottom"] = "top"
    value: str = ""  # saisie brute, ex. « 38 5/8 »
    inches: float = 0.0  # distance décimale (po) depuis la référence


class RoomOpening(BaseModel):
    """Une ouverture (porte ou fenêtre) placée sur un mur d'une salle.

    `position` = distance depuis le coin de référence du mur (coin ouest
    pour les murs nord/sud, coin nord pour les murs est/ouest), ou centre
    du mur si `position_mode` = « centre ». Mesures conservées en double :
    saisie brute + pouces décimaux.
    """

    kind: Literal["porte", "fenetre"] = "porte"
    wall: Literal["nord", "sud", "est", "ouest"] = "sud"
    position_mode: Literal["coin", "centre"] = "coin"
    position: str = ""  # saisie brute depuis le coin, ex. « 24 »
    position_inches: Optional[float] = None
    width: str = ""  # saisie brute, ex. « 32 » ou « 48 »
    width_inches: float = 0.0
    height: str = ""  # saisie brute, ex. « 80 » ou « 36 »
    height_inches: float = 0.0
    sill_height: str = ""  # fenêtre seulement : hauteur du seuil (brute)
    sill_inches: Optional[float] = None  # fenêtre seulement : seuil en pouces
    direction: str = ""  # porte : sens d'ouverture (in_left, in_right, ...)


class PlanSymbol(BaseModel):
    """Un symbole électricité ou plomberie placé sur le plan d'une salle.

    `placement` dit où il vit :
      - « mur » : sur `wall`, `position` le long du mur depuis son coin de
        référence (même convention que les ouvertures) et `offset` = hauteur
        depuis le plancher;
      - « plafond » / « plancher » : `position` depuis le mur ouest et
        `offset` depuis le mur nord.
    Mesures conservées en double : saisie brute + pouces décimaux.
    """

    kind: Literal[
        "prise",
        "prise_ddft",
        "interrupteur",
        "luminaire_plafond",
        "encastre",
        "prise_tv",
        "lavabo",
        "toilette",
        "bain",
        "douche",
        "evier",
        "drain",
        "laveuse",
        "chauffe_eau",
    ] = "prise"
    placement: Literal["mur", "plafond", "plancher"] = "mur"
    wall: Optional[Literal["nord", "sud", "est", "ouest"]] = None
    position: str = ""  # saisie brute, ex. « 24 »
    position_inches: Optional[float] = None
    offset: str = ""  # saisie brute : hauteur (mur) ou distance du nord
    offset_inches: Optional[float] = None


class QuoteLine(BaseModel):
    """Une ligne de soumission générée depuis les matériaux du plan.

    Le prix unitaire part à 0 : il est rempli par Camsley, jamais inventé.
    `amount` est le montant calculé par le frontend (quantité × prix).
    """

    description: str = ""
    quantity: float = 0.0
    unit: str = ""
    unit_price: float = Field(default=0.0, ge=0)
    amount: float = 0.0
    kind: Literal["materiau", "main_oeuvre", "autre"] = "materiau"


class RoomData(BaseModel):
    """Données d'un plan « salle » : dimensions de la pièce + ouvertures."""

    length: str = ""  # longueur (axe ouest-est), saisie brute
    width: str = ""  # largeur/profondeur (axe nord-sud), saisie brute
    ceiling_height: str = ""  # hauteur de plafond, saisie brute
    length_inches: Optional[float] = None
    width_inches: Optional[float] = None
    ceiling_inches: Optional[float] = None
    openings: List[RoomOpening] = Field(default_factory=list, max_length=40)
    symbols: List[PlanSymbol] = Field(default_factory=list, max_length=80)


class PlanCreate(BaseModel):
    name: str
    client_name: str = ""
    plan_type: Literal["porte", "salle"] = "porte"
    width: str
    height: str
    width_inches: float = Field(gt=0)
    height_inches: float = Field(gt=0)
    handle_from_bottom: str = ""
    handle_from_bottom_inches: Optional[float] = None
    handle_from_edge: str = ""
    handle_from_edge_inches: Optional[float] = None
    hinge_side: Literal["left", "right"] = "left"
    opening_direction: str = ""
    hinges: List[HingeMeasure] = Field(default_factory=list, max_length=3)
    room: Optional[RoomData] = None  # plan_type « salle » seulement
    quote_lines: List[QuoteLine] = Field(default_factory=list, max_length=100)
    notes: str = ""


class PlanUpdate(BaseModel):
    name: Optional[str] = None
    client_name: Optional[str] = None
    plan_type: Optional[Literal["porte", "salle"]] = None
    width: Optional[str] = None
    height: Optional[str] = None
    width_inches: Optional[float] = Field(default=None, gt=0)
    height_inches: Optional[float] = Field(default=None, gt=0)
    handle_from_bottom: Optional[str] = None
    handle_from_bottom_inches: Optional[float] = None
    handle_from_edge: Optional[str] = None
    handle_from_edge_inches: Optional[float] = None
    hinge_side: Optional[Literal["left", "right"]] = None
    opening_direction: Optional[str] = None
    hinges: Optional[List[HingeMeasure]] = Field(default=None, max_length=3)
    room: Optional[RoomData] = None
    quote_lines: Optional[List[QuoteLine]] = Field(default=None, max_length=100)
    notes: Optional[str] = None


def build_plans_router(db, get_current_user) -> APIRouter:
    router = APIRouter(tags=["Plans"])

    @router.get("/admin/plans")
    async def list_plans(limit: int = 100, user: dict = Depends(get_current_user)):
        plans = (
            await db.plans.find({}, {"_id": 0})
            .sort("created_at", -1)
            .to_list(min(limit, 500))
        )
        return plans

    @router.post("/admin/plans")
    async def create_plan(body: PlanCreate, user: dict = Depends(get_current_user)):
        now = datetime.now(timezone.utc).isoformat()
        doc = {
            **body.model_dump(),
            "id": str(uuid.uuid4()),
            "created_by": user.get("full_name", user.get("email")),
            "created_at": now,
            "updated_at": now,
        }
        await db.plans.insert_one(doc)
        doc.pop("_id", None)
        return doc

    @router.get("/admin/plans/{plan_id}")
    async def get_plan(plan_id: str, user: dict = Depends(get_current_user)):
        plan = await db.plans.find_one({"id": plan_id}, {"_id": 0})
        if not plan:
            raise HTTPException(status_code=404, detail="Plan introuvable")
        return plan

    @router.patch("/admin/plans/{plan_id}")
    async def update_plan(
        plan_id: str, body: PlanUpdate, user: dict = Depends(get_current_user)
    ):
        patch = body.model_dump(exclude_none=True)
        if not patch:
            raise HTTPException(status_code=400, detail="Aucune modification fournie")
        patch["updated_at"] = datetime.now(timezone.utc).isoformat()
        result = await db.plans.update_one({"id": plan_id}, {"$set": patch})
        if result.matched_count == 0:
            raise HTTPException(status_code=404, detail="Plan introuvable")
        return await db.plans.find_one({"id": plan_id}, {"_id": 0})

    @router.delete("/admin/plans/{plan_id}")
    async def delete_plan(plan_id: str, user: dict = Depends(get_current_user)):
        result = await db.plans.delete_one({"id": plan_id})
        if result.deleted_count == 0:
            raise HTTPException(status_code=404, detail="Plan introuvable")
        return {"success": True}

    return router
