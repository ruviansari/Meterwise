from django.urls import path

from .views import (
    BillDetailView,
    BillListCreateView,
    BillReceiptView,
    CalculationView,
    OCRView,
    PropertySettingsView,
    ReceiptPreviewView,
)

urlpatterns = [
    path('ocr/', OCRView.as_view(), name='ocr'),
    path('calculate/', CalculationView.as_view(), name='calculate'),
    path('bills/', BillListCreateView.as_view(), name='bill-list-create'),
    path('bills/<int:bill_id>/', BillDetailView.as_view(), name='bill-detail'),
    path('bills/<int:bill_id>/receipt/', BillReceiptView.as_view(), name='bill-receipt'),
    path('receipts/preview/', ReceiptPreviewView.as_view(), name='receipt-preview'),
    path('settings/', PropertySettingsView.as_view(), name='property-settings'),
]
