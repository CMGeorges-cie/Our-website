"""Shared Pydantic models for Déco Touché — extracted from server.py.

Used by server.py and by routers/ extracted from the monolith.
Keep this module side-effect free: no DB, no logger, no env vars.
"""
from __future__ import annotations

import uuid
from datetime import datetime, timedelta, timezone
from enum import Enum
from typing import Dict, List, Optional

from pydantic import BaseModel, ConfigDict, EmailStr, Field, model_validator


# ==================== ENUMS ====================
class ServiceType(str, Enum):
    MANUAL = "manual"
    FURNITURE = "furniture"
    TECH = "tech"
    MURS_ACCENT = "murs-accent"
    DEMOLITION = "demolition"
    HVAC = "hvac"
    MAINTENANCE = "maintenance"


class UrgencyLevel(str, Enum):
    NORMAL = "normal"
    URGENT = "urgent"


class LeadStatus(str, Enum):
    NEW = "new"
    CONTACTED = "contacted"
    QUOTED = "quoted"
    WON = "won"
    LOST = "lost"


class LeadSource(str, Enum):
    INSTAGRAM = "instagram"
    FACEBOOK = "facebook"
    GOOGLE = "google"
    REFERRAL = "referral"
    WEBSITE = "website"
    OTHER = "other"


class ItemType(str, Enum):
    BED = "bed"
    DRESSER = "dresser"
    DESK = "desk"
    WARDROBE = "wardrobe"
    SOFA = "sofa"
    TABLE = "table"
    CHAIR = "chair"
    SHELF = "shelf"
    OTHER = "other"


class ItemBrand(str, Enum):
    IKEA = "ikea"
    JYSK = "jysk"
    STRUCTUBE = "structube"
    WAYFAIR = "wayfair"
    OTHER = "other"


class UserRole(str, Enum):
    ADMIN = "admin"
    STAFF = "staff"


class ClientStatus(str, Enum):
    ACTIVE = "active"
    INACTIVE = "inactive"
    PROSPECT = "prospect"


class InvoiceStatus(str, Enum):
    DRAFT = "draft"
    SENT = "sent"
    PAID = "paid"
    PARTIAL = "partial"
    OVERDUE = "overdue"
    CANCELLED = "cancelled"


class ProjectStatus(str, Enum):
    PENDING = "pending"
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"
    ON_HOLD = "on_hold"
    CANCELLED = "cancelled"


class PaymentMethod(str, Enum):
    CASH = "cash"
    ETRANSFER = "etransfer"       # Interac e-Transfer (Canadian)
    CREDIT_CARD = "credit_card"
    CHEQUE = "cheque"
    STRIPE = "stripe"             # Automated: Stripe checkout (card/Apple Pay/Google Pay)
    WISE = "wise"                 # International wire via Wise
    OTHER = "other"


# ==================== LEAD MODELS ====================
class LeadItemBase(BaseModel):
    item_type: ItemType
    brand: ItemBrand
    model: str = ""
    quantity: int = 1
    wall_anchor_required: bool = False


class LeadItem(LeadItemBase):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))


class LeadBase(BaseModel):
    full_name: str
    # Coordonnées assouplies : un lead saisi à la main (ex. Facebook) peut
    # n'avoir que le téléphone OU que le courriel. Le formulaire public,
    # lui, continue d'exiger les deux (voir LeadCreate).
    phone: str = ""
    email: Optional[EmailStr] = None
    service_type: ServiceType
    address: str = ""
    city: str = ""
    preferred_date: Optional[str] = None
    urgency_level: UrgencyLevel = UrgencyLevel.NORMAL
    description: str = ""
    source: LeadSource = LeadSource.WEBSITE
    recaptcha_token: Optional[str] = None


class LeadCreate(LeadBase):
    # Formulaire public : téléphone ET courriel restent obligatoires.
    phone: str
    email: EmailStr
    items: Optional[List[LeadItemBase]] = None
    photos: List[str] = []


class LeadAdminCreate(BaseModel):
    """Création manuelle d'un lead par l'admin (ex. lead Facebook).

    Nom obligatoire, et téléphone OU courriel (au moins un des deux).
    """

    full_name: str
    phone: str = ""
    email: Optional[EmailStr] = None
    service_type: ServiceType = ServiceType.MAINTENANCE
    source: LeadSource = LeadSource.FACEBOOK
    description: str = ""
    notes: str = ""
    address: str = ""
    city: str = ""

    @model_validator(mode="after")
    def _phone_or_email_required(self):
        if not (self.phone or "").strip() and not (self.email or "").strip():
            raise ValueError(
                "Un numéro de téléphone ou un courriel est requis (au moins un des deux)."
            )
        return self


class Lead(LeadBase):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    status: LeadStatus = LeadStatus.NEW
    items: List[LeadItem] = []
    photos: List[str] = []
    notes: str = ""
    client_id: Optional[str] = None
    contact_channels: Dict[str, str] = {}
    preferred_channel: str = ""


class LeadUpdate(BaseModel):
    status: Optional[LeadStatus] = None
    notes: Optional[str] = None
    client_id: Optional[str] = None
    contact_channels: Optional[Dict[str, str]] = None
    preferred_channel: Optional[str] = None


# ==================== CLIENT MODELS ====================
class ClientBase(BaseModel):
    full_name: str
    # Assoupli comme pour les leads : téléphone OU courriel suffit
    # (validé dans ClientCreate); les deux restent acceptés.
    email: Optional[EmailStr] = None
    phone: str = ""
    address: str = ""
    city: str = ""
    postal_code: str = ""
    company_name: Optional[str] = None
    notes: str = ""
    contact_channels: Dict[str, str] = {}  # whatsapp, instagram, snapchat, tiktok, signal, messenger
    preferred_channel: str = ""
    source: str = ""  # where the client came from


class ClientCreate(ClientBase):
    @model_validator(mode="after")
    def _phone_or_email_required(self):
        if not (self.phone or "").strip() and not (self.email or "").strip():
            raise ValueError(
                "Un numéro de téléphone ou un courriel est requis (au moins un des deux)."
            )
        return self


class Client(ClientBase):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    status: ClientStatus = ClientStatus.ACTIVE
    total_revenue: float = 0
    total_projects: int = 0
    lead_id: Optional[str] = None


class ClientUpdate(BaseModel):
    full_name: Optional[str] = None
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    address: Optional[str] = None
    city: Optional[str] = None
    postal_code: Optional[str] = None
    company_name: Optional[str] = None
    notes: Optional[str] = None
    status: Optional[ClientStatus] = None
    contact_channels: Optional[Dict[str, str]] = None
    preferred_channel: Optional[str] = None
    source: Optional[str] = None


# ==================== CONTACT FORM ====================
class ContactForm(BaseModel):
    name: str
    email: EmailStr
    phone: str = ""
    subject: str
    message: str
    recaptcha_token: Optional[str] = None


# ==================== QUOTE MODELS ====================
class QuoteLineBase(BaseModel):
    description: str
    quantity: float = 1
    unit_price: float
    market_price: Optional[float] = None
    line_type: str = "labor"
    cost_price: Optional[float] = None  # For margin calculation
    # --- Outil d'estimations ---
    # Main-d'œuvre : heures estimées de l'étape et taux horaire appliqué.
    # Si les deux sont fournis, le total de la ligne = heures × taux.
    hours: Optional[float] = None
    hourly_rate: Optional[float] = None
    # Matériaux : qui achète la ligne.
    #   "fournisseur" = Déco Touché l'achète chez un fournisseur actif
    #   "client"      = le client l'achète lui-même (indicatif, hors total)
    source_type: str = "fournisseur"
    source_name: Optional[str] = None  # Nom du fournisseur ou du magasin
    # "confirme" = prix connu et inclus au total;
    # "a_confirmer" = prix pas encore connu, affiché tel quel, hors total.
    price_status: str = "confirme"


class QuoteLine(QuoteLineBase):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    line_total: float = 0
    margin_amount: float = 0


class QuoteRoom(BaseModel):
    """Pièce ou zone visitée chez le client, avec les mesures prises sur
    place (en pieds). Les mesures sont stockées, affichées dans l'admin et
    incluses à la section « Documentation visuelle » du PDF."""
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str  # Libellé libre : « Salon », « Mur télé », « Cuisine »…
    length_ft: Optional[float] = None
    width_ft: Optional[float] = None
    height_ft: Optional[float] = None
    notes: str = ""


class QuotePhoto(BaseModel):
    """Photo jointe à l'estimation.
    kind = "lieux"   : photo des lieux prise lors de la visite;
    kind = "croquis" : croquis/dessin du projet.
    room_name rattache la photo à une pièce (libellé libre, même texte que
    QuoteRoom.name)."""
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    url: str
    room_name: str = ""
    caption: str = ""
    kind: str = "lieux"


class QuoteCreate(BaseModel):
    lead_id: str
    lines: List[QuoteLineBase]
    contingency_percent: float = 15.0
    # Pourcentage d'achat / administration / magasinage appliqué aux
    # matériaux que Déco Touché achète (jamais aux achats du client).
    # None = non précisé (anciens appels) → 0. L'outil d'estimations
    # envoie toujours sa valeur (15 % par défaut dans l'interface).
    admin_percent: Optional[float] = None
    notes: str = ""
    delivery_fee: float = 0
    urgency_fee: float = 0
    validity_days: int = 30
    # Documentation visuelle : pièces mesurées et photos/croquis de la visite.
    rooms: List[QuoteRoom] = []
    photos: List[QuotePhoto] = []


class Quote(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    lead_id: str
    client_id: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    valid_until: datetime = Field(
        default_factory=lambda: datetime.now(timezone.utc) + timedelta(days=30)
    )
    lines: List[QuoteLine] = []
    subtotal_material: float = 0
    subtotal_labor: float = 0
    # Outil d'estimations : frais d'achat/admin/magasinage, achats du client
    # (indicatif, hors total), prix à confirmer (hors total), heures totales.
    admin_percent: float = 0
    admin_amount: float = 0
    client_material_total: float = 0
    unconfirmed_material_total: float = 0
    total_hours: float = 0
    validity_days: int = 30
    # Documentation visuelle (vide pour les anciennes soumissions).
    rooms: List[QuoteRoom] = []
    photos: List[QuotePhoto] = []
    delivery_fee: float = 0
    urgency_fee: float = 0
    subtotal_before_contingency: float = 0
    contingency_percent: float = 15.0
    contingency_amount: float = 0
    subtotal_before_tax: float = 0
    tps_rate: float = 5.0
    tps_amount: float = 0
    tvq_rate: float = 9.975
    tvq_amount: float = 0
    total_with_tax: float = 0
    market_price_total: float = 0
    cmgeorges_savings: float = 0
    total_cost: float = 0
    gross_margin: float = 0
    margin_percent: float = 0
    deposit_amount: float = 0
    milestone_amount: float = 0
    final_amount: float = 0
    notes: str = ""
    status: str = "draft"


# ==================== SIGNATURE ====================
class SignatureData(BaseModel):
    signature_base64: str
    signer_name: Optional[str] = None
    signer_email: Optional[str] = None


# ==================== INVOICE MODELS ====================
class InvoiceLineBase(BaseModel):
    description: str
    quantity: int = 1
    unit_price: float
    line_type: str = "service"


class InvoiceLine(InvoiceLineBase):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    line_total: float = 0


class InvoiceCreate(BaseModel):
    client_id: str
    quote_id: Optional[str] = None
    project_id: Optional[str] = None
    lines: List[InvoiceLineBase]
    notes: str = ""
    due_date: Optional[str] = None
    payment_terms: str = "Net 30"


class Invoice(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    invoice_number: str = ""
    client_id: str
    quote_id: Optional[str] = None
    project_id: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    due_date: Optional[datetime] = None
    lines: List[InvoiceLine] = []
    subtotal: float = 0
    tps_amount: float = 0
    tvq_amount: float = 0
    total: float = 0
    amount_paid: float = 0
    balance_due: float = 0
    status: InvoiceStatus = InvoiceStatus.DRAFT
    payment_terms: str = "Net 30"
    notes: str = ""
    payments: List[dict] = []
    payment_link_token: Optional[str] = None
    payment_link_created_at: Optional[str] = None


class InvoiceUpdate(BaseModel):
    status: Optional[InvoiceStatus] = None
    notes: Optional[str] = None
    due_date: Optional[str] = None


class PaymentCreate(BaseModel):
    amount: float
    method: PaymentMethod
    notes: str = ""


# ==================== PROJECT MODELS ====================
class ProjectCreate(BaseModel):
    client_id: str
    quote_id: Optional[str] = None
    title: str
    description: str = ""
    service_type: ServiceType
    scheduled_date: Optional[str] = None
    estimated_hours: Optional[float] = None


class Project(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    client_id: str
    quote_id: Optional[str] = None
    invoice_id: Optional[str] = None
    title: str
    description: str = ""
    service_type: ServiceType
    status: ProjectStatus = ProjectStatus.PENDING
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    scheduled_date: Optional[datetime] = None
    completed_date: Optional[datetime] = None
    estimated_hours: Optional[float] = None
    actual_hours: Optional[float] = None
    total_revenue: float = 0
    total_cost: float = 0
    notes: str = ""
    tasks: list = []
    photos: list = []
    timeline: list = []
    progress: int = 0


class ProjectTask(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    title: str
    description: str = ""
    status: str = "pending"
    assigned_to: Optional[str] = None
    due_date: Optional[str] = None
    completed_at: Optional[str] = None
    order: int = 0


class ProjectTaskCreate(BaseModel):
    title: str
    description: str = ""
    assigned_to: Optional[str] = None
    due_date: Optional[str] = None


class ProjectPhoto(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    url: str
    caption: str = ""
    uploaded_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    uploaded_by: Optional[str] = None


class ProjectTimelineEvent(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    event_type: str
    description: str
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    created_by: Optional[str] = None
    metadata: dict = {}


class ProjectUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    status: Optional[ProjectStatus] = None
    scheduled_date: Optional[str] = None
    completed_date: Optional[str] = None
    actual_hours: Optional[float] = None
    notes: Optional[str] = None
    address: Optional[str] = None


class ProjectMessage(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    project_id: str
    sender_type: str
    sender_id: str
    sender_name: str
    content: str
    attachments: list = []
    is_read: bool = False
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


class ProjectMessageCreate(BaseModel):
    content: str
    attachments: list = []
