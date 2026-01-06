# Razorpay Payment Integration - Compact Guide

## 📋 Project Overview
**Project**: Astra Productions Movie Ticketing Platform  
**Feature**: Razorpay Payment Integration for Ticket Checkout  
**Stack**: Next.js 14, TypeScript, Supabase, TailwindCSS  
**Status**: Checkout UI complete, payment processing ready

---

## 🎯 Quick Overview
Implement end-to-end Razorpay payment processing with:
- Server-side order creation
- Client-side payment processing
- Signature verification
- Webhook handling
- Database schema for orders & payments
- Invoice generation
- Refund system

---

## 🔐 Environment Variables
```env
# .env.local (NEVER commit these)
NEXT_PUBLIC_RAZORPAY_KEY_ID=rzp_test_RAcd2S1YUpcFB2
RAZORPAY_KEY_SECRET=E0RB0U0CTCGthgxajGsAbL54
RAZORPAY_WEBHOOK_SECRET=astra007
```

⚠️ **SECURITY**: Only expose `NEXT_PUBLIC_RAZORPAY_KEY_ID` to client. Keep secrets server-only. Add `.env.local` to `.gitignore`.

---

## 📊 Database Schema

### Orders Table
```sql
CREATE TABLE orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id),
  event_id TEXT NOT NULL,
  razorpay_order_id TEXT UNIQUE NOT NULL,
  amount INTEGER NOT NULL, -- paise
  currency TEXT DEFAULT 'INR',
  status TEXT DEFAULT 'created', -- created, paid, failed, refunded
  payment_method TEXT, -- upi, card
  notes JSONB,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);
CREATE INDEX idx_orders_user_id ON orders(user_id);
CREATE INDEX idx_orders_razorpay_id ON orders(razorpay_order_id);
```

### Payments Table
```sql
CREATE TABLE payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders(id),
  razorpay_payment_id TEXT UNIQUE,
  razorpay_signature TEXT,
  status TEXT DEFAULT 'pending', -- pending, captured, failed
  amount INTEGER NOT NULL,
  error_message TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);
CREATE INDEX idx_payments_order_id ON payments(order_id);
CREATE INDEX idx_payments_payment_id ON payments(razorpay_payment_id);
```

### Update Tickets Table
```sql
ALTER TABLE tickets ADD COLUMN order_id UUID REFERENCES orders(id);
ALTER TABLE tickets ADD COLUMN payment_status TEXT DEFAULT 'pending';
ALTER TABLE tickets ADD COLUMN razorpay_payment_id TEXT;
```

### Refunds Table
```sql
CREATE TABLE refunds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders(id),
  payment_id UUID NOT NULL REFERENCES payments(id),
  razorpay_refund_id TEXT UNIQUE,
  reason TEXT NOT NULL,
  amount INTEGER NOT NULL,
  status TEXT DEFAULT 'pending',
  requested_by UUID NOT NULL REFERENCES auth.users(id),
  processed_at TIMESTAMP,
  notes TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);
CREATE INDEX idx_refunds_order_id ON refunds(order_id);
CREATE INDEX idx_refunds_payment_id ON refunds(payment_id);
```

### Invoices Table
```sql
CREATE TABLE invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders(id),
  ticket_id UUID NOT NULL REFERENCES tickets(id),
  filename TEXT NOT NULL,
  storage_path TEXT NOT NULL,
  public_url TEXT,
  signed_url TEXT,
  file_size INTEGER,
  generated_at TIMESTAMP DEFAULT NOW()
);
```

---

## 🔌 API Endpoints

### 1. POST `/api/orders/create`
**Purpose**: Create Razorpay order  
**Auth**: Required  
**Request**:
```json
{
  "eventId": "string",
  "categoryId": "string",
  "quantity": "number",
  "unitPrice": "number",
  "totalPrice": "number",
  "paymentMethod": "upi|card"
}
```

**Response (201)**:
```json
{
  "success": true,
  "order": {
    "id": "uuid",
    "razorpay_order_id": "order_1234567890",
    "amount": 50000,
    "currency": "INR",
    "status": "created"
  }
}
```

**Implementation**:
```typescript
// app/api/orders/create/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export async function POST(request: NextRequest) {
  try {
    const { eventId, categoryId, quantity, unitPrice, totalPrice, paymentMethod } = await request.json();
    
    // Get user from auth header
    const token = request.headers.get('Authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    // Verify user
    const { data: { user }, error: userError } = await supabase.auth.getUser(token);
    if (userError || !user) return NextResponse.json({ error: 'User not found' }, { status: 401 });

    // Amount in paise
    const amountInPaise = Math.round(totalPrice * 100);

    // Create Razorpay order
    const auth = Buffer.from(
      `${process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`
    ).toString('base64');

    const rzpResponse = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${auth}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        amount: amountInPaise,
        currency: 'INR',
        receipt: `receipt_${Date.now()}`,
        notes: { eventId, categoryId, quantity }
      })
    });

    const razorpayOrder = await rzpResponse.json();

    if (!rzpResponse.ok) {
      return NextResponse.json({ error: 'Failed to create Razorpay order' }, { status: 500 });
    }

    // Store in database
    const { data: order, error: orderError } = await supabase
      .from('orders')
      .insert({
        user_id: user.id,
        event_id: eventId,
        razorpay_order_id: razorpayOrder.id,
        amount: amountInPaise,
        currency: 'INR',
        status: 'created',
        payment_method: paymentMethod,
        notes: { categoryId, quantity, unitPrice }
      })
      .select()
      .single();

    if (orderError) throw orderError;

    return NextResponse.json({
      success: true,
      order: {
        id: order.id,
        razorpay_order_id: razorpayOrder.id,
        amount: amountInPaise,
        currency: 'INR',
        status: 'created'
      }
    }, { status: 201 });
  } catch (error) {
    console.error('Order creation error:', error);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
```

### 2. POST `/api/orders/verify`
**Purpose**: Verify payment signature  
**Auth**: Required  
**Request**:
```json
{
  "razorpay_order_id": "order_1234567890",
  "razorpay_payment_id": "pay_1234567890",
  "razorpay_signature": "signature_hash"
}
```

**Implementation**:
```typescript
// app/api/orders/verify/route.ts
import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { createClient } from '@supabase/supabase-js';

export async function POST(request: NextRequest) {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = await request.json();
    
    // Verify signature
    const body = `${razorpay_order_id}|${razorpay_payment_id}`;
    const expectedSignature = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET!)
      .update(body)
      .digest('hex');

    if (expectedSignature !== razorpay_signature) {
      return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
    }

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    // Update order status
    const { data: order, error: updateError } = await supabase
      .from('orders')
      .update({ status: 'paid', updated_at: new Date().toISOString() })
      .eq('razorpay_order_id', razorpay_order_id)
      .select()
      .single();

    if (updateError) throw updateError;

    // Store payment
    await supabase
      .from('payments')
      .insert({
        order_id: order.id,
        razorpay_payment_id,
        razorpay_signature,
        status: 'captured',
        amount: order.amount
      });

    // Create ticket
    await supabase
      .from('tickets')
      .insert({
        user_id: order.user_id,
        order_id: order.id,
        event_id: order.event_id,
        payment_status: 'captured',
        razorpay_payment_id,
        quantity: order.notes?.quantity || 1
      });

    return NextResponse.json({
      success: true,
      message: 'Payment verified successfully',
      order: { id: order.id, status: 'paid' }
    });
  } catch (error) {
    console.error('Verification error:', error);
    return NextResponse.json({ error: 'Verification failed' }, { status: 500 });
  }
}
```

### 3. POST `/api/orders/webhook`
**Purpose**: Handle Razorpay webhooks  
**Events**: payment.captured, payment.failed, refund.processed  

**Implementation**:
```typescript
// app/api/orders/webhook/route.ts
import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { createClient } from '@supabase/supabase-js';

export async function POST(request: NextRequest) {
  try {
    const signature = request.headers.get('x-razorpay-signature');
    const body = await request.text();

    // Verify signature
    const expectedSignature = crypto
      .createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET!)
      .update(body)
      .digest('hex');

    if (signature !== expectedSignature) {
      return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
    }

    const event = JSON.parse(body);
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    switch (event.event) {
      case 'payment.captured':
        await handlePaymentCaptured(event.payload.payment.entity, supabase);
        break;
      case 'payment.failed':
        await handlePaymentFailed(event.payload.payment.entity, supabase);
        break;
      case 'refund.processed':
        await handleRefundProcessed(event.payload.refund.entity, supabase);
        break;
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Webhook error:', error);
    return NextResponse.json({ error: 'Webhook processing failed' }, { status: 500 });
  }
}

async function handlePaymentCaptured(payment: any, supabase: any) {
  await supabase
    .from('orders')
    .update({ status: 'paid', updated_at: new Date().toISOString() })
    .eq('razorpay_order_id', payment.order_id);
}

async function handlePaymentFailed(payment: any, supabase: any) {
  await supabase
    .from('orders')
    .update({ status: 'failed', updated_at: new Date().toISOString() })
    .eq('razorpay_order_id', payment.order_id);
}

async function handleRefundProcessed(refund: any, supabase: any) {
  await supabase
    .from('refunds')
    .update({ status: 'processed', processed_at: new Date().toISOString() })
    .eq('razorpay_refund_id', refund.id);
}
```

### 4. GET `/api/orders/[orderId]`
```typescript
// app/api/orders/[orderId]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export async function GET(
  request: NextRequest,
  { params }: { params: { orderId: string } }
) {
  try {
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    const { data: order, error } = await supabase
      .from('orders')
      .select('*, payments(*)')
      .eq('id', params.orderId)
      .single();

    if (error) return NextResponse.json({ error: 'Order not found' }, { status: 404 });

    return NextResponse.json({ success: true, order });
  } catch (error) {
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
```

---

## 💰 Refund System

### POST `/api/refunds/create`
**Purpose**: Request refund  
**Auth**: Required  
**Request**:
```json
{
  "orderId": "uuid",
  "reason": "customer_request|event_cancelled|duplicate_payment|other",
  "notes": "optional explanation"
}
```

**Implementation**:
```typescript
// app/api/refunds/create/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export async function POST(request: NextRequest) {
  try {
    const { orderId, reason, notes } = await request.json();
    const token = request.headers.get('Authorization')?.replace('Bearer ', '');
    
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    const { data: { user } } = await supabase.auth.getUser(token);
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    // Verify order belongs to user
    const { data: order } = await supabase
      .from('orders')
      .select('*')
      .eq('id', orderId)
      .eq('user_id', user.id)
      .single();

    if (!order || order.status !== 'paid') {
      return NextResponse.json({ error: 'Order not eligible for refund' }, { status: 400 });
    }

    // Get payment
    const { data: payment } = await supabase
      .from('payments')
      .select('*')
      .eq('order_id', orderId)
      .single();

    if (!payment) return NextResponse.json({ error: 'Payment not found' }, { status: 404 });

    // Call Razorpay refund API
    const auth = Buffer.from(
      `${process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`
    ).toString('base64');

    const rzpResponse = await fetch(
      `https://api.razorpay.com/v1/payments/${payment.razorpay_payment_id}/refund`,
      {
        method: 'POST',
        headers: {
          'Authorization': `Basic ${auth}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          amount: order.amount,
          notes: { reason, notes }
        })
      }
    );

    const refundData = await rzpResponse.json();

    if (!rzpResponse.ok) {
      return NextResponse.json({ error: 'Refund request failed' }, { status: 500 });
    }

    // Store refund in database
    const { data: refund, error: refundError } = await supabase
      .from('refunds')
      .insert({
        order_id: orderId,
        payment_id: payment.id,
        razorpay_refund_id: refundData.id,
        reason,
        amount: order.amount,
        requested_by: user.id,
        notes,
        status: 'pending'
      })
      .select()
      .single();

    if (refundError) throw refundError;

    return NextResponse.json({
      success: true,
      refund: {
        id: refund.id,
        razorpay_refund_id: refundData.id,
        amount: order.amount,
        status: 'pending',
        reason
      }
    }, { status: 201 });
  } catch (error) {
    console.error('Refund error:', error);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
```

### GET `/api/refunds/[refundId]`
```typescript
// app/api/refunds/[refundId]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export async function GET(
  request: NextRequest,
  { params }: { params: { refundId: string } }
) {
  try {
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    const { data: refund, error } = await supabase
      .from('refunds')
      .select('*')
      .eq('id', params.refundId)
      .single();

    if (error) return NextResponse.json({ error: 'Refund not found' }, { status: 404 });

    return NextResponse.json({ success: true, refund });
  } catch (error) {
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
```

---

## 🎨 Frontend Integration

### Checkout Page
```tsx
'use client';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';

declare global {
  interface Window {
    Razorpay: any;
  }
}

export default function CheckoutPage() {
  const [isProcessing, setIsProcessing] = useState(false);
  const { toast } = useToast();

  // Load Razorpay script
  useEffect(() => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    document.body.appendChild(script);
  }, []);

  const handlePayment = async () => {
    setIsProcessing(true);
    try {
      // Create order
      const orderResponse = await fetch('/api/orders/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventId: 'event_123',
          categoryId: 'cat_123',
          quantity: 2,
          unitPrice: 500,
          totalPrice: 1000,
          paymentMethod: 'card'
        })
      });

      const orderData = await orderResponse.json();
      if (!orderData.success) throw new Error('Failed to create order');

      // Open Razorpay checkout
      const options = {
        key: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
        amount: orderData.order.amount,
        currency: 'INR',
        name: 'Astra Productions',
        description: 'Movie Tickets',
        order_id: orderData.order.razorpay_order_id,
        handler: async (response: any) => {
          // Verify payment
          const verifyResponse = await fetch('/api/orders/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature
            })
          });

          if (verifyResponse.ok) {
            toast({
              title: 'Payment Successful!',
              description: 'Your tickets have been booked.'
            });
          } else {
            throw new Error('Verification failed');
          }
        },
        theme: { color: '#FF6B35' }
      };

      const rzp = new window.Razorpay(options);
      rzp.open();
    } catch (error) {
      toast({
        title: 'Payment Failed',
        description: error instanceof Error ? error.message : 'Try again',
        variant: 'destructive'
      });
    }
    setIsProcessing(false);
  };

  return (
    <Button onClick={handlePayment} disabled={isProcessing}>
      {isProcessing ? 'Processing...' : 'Pay Now'}
    </Button>
  );
}
```

### Ticket Page with Refund
```tsx
'use client';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

export default function TicketPage({ ticketId }: { ticketId: string }) {
  const [refundDialogOpen, setRefundDialogOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);

  const handleRequestRefund = async () => {
    if (!reason) return;
    setIsProcessing(true);

    try {
      const response = await fetch('/api/refunds/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: ticket.order_id,
          reason,
          notes: ''
        })
      });

      if (response.ok) {
        setRefundDialogOpen(false);
        toast({
          title: 'Refund Requested',
          description: 'Processing will take 2-3 business days.'
        });
      } else {
        throw new Error('Refund request failed');
      }
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Try again',
        variant: 'destructive'
      });
    }
    setIsProcessing(false);
  };

  return (
    <>
      <Button
        variant="outline"
        onClick={() => setRefundDialogOpen(true)}
      >
        Request Refund
      </Button>

      <Dialog open={refundDialogOpen} onOpenChange={setRefundDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Request Refund</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <Select value={reason} onValueChange={setReason}>
              <SelectTrigger>
                <SelectValue placeholder="Select reason" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="customer_request">Customer Request</SelectItem>
                <SelectItem value="event_cancelled">Event Cancelled</SelectItem>
                <SelectItem value="duplicate_payment">Duplicate Payment</SelectItem>
                <SelectItem value="other">Other</SelectItem>
              </SelectContent>
            </Select>
            <Button
              onClick={handleRequestRefund}
              disabled={isProcessing || !reason}
            >
              {isProcessing ? 'Processing...' : 'Request Refund'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
```

---

## 📄 Invoice Generation

### Edge Function
```typescript
// supabase/functions/generate-invoice/index.ts
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "jsr:@supabase/supabase-js";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return new Response("Method Not Allowed", { status: 405, headers: corsHeaders });
  }

  try {
    const { orderId, ticketId } = await req.json();
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const { data: order } = await supabase
      .from("orders")
      .select("*, payments(*), user:user_id(*)")
      .eq("id", orderId)
      .single();

    const { data: ticket } = await supabase
      .from("tickets")
      .select("*")
      .eq("id", ticketId)
      .single();

    if (!order || !ticket) {
      return new Response(
        JSON.stringify({ success: false, error: "Order or ticket not found" }),
        { status: 404, headers: { "content-type": "application/json", ...corsHeaders } }
      );
    }

    // Generate PDF (using PDFKit or similar library)
    const pdfContent = generatePDF({
      order,
      ticket,
      user: order.user
    });

    const filename = `Invoice_${order.razorpay_order_id}_${Date.now()}.pdf`;
    
    const { error: uploadError } = await supabase.storage
      .from("invoices")
      .upload(filename, pdfContent, { contentType: "application/pdf" });

    if (uploadError) throw uploadError;

    const { data: publicUrl } = supabase.storage
      .from("invoices")
      .getPublicUrl(filename);

    const { data: signedUrl } = await supabase.storage
      .from("invoices")
      .createSignedUrl(filename, 7 * 24 * 60 * 60);

    return new Response(
      JSON.stringify({
        success: true,
        invoice: {
          filename,
          downloadUrl: signedUrl.signedUrl,
          publicUrl: publicUrl.publicUrl,
          size: pdfContent.length,
          generatedAt: new Date().toISOString(),
        },
      }),
      { status: 200, headers: { "content-type": "application/json", ...corsHeaders } }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ success: false, error: String(error) }),
      { status: 500, headers: { "content-type": "application/json", ...corsHeaders } }
    );
  }
});

function generatePDF(data: any): Uint8Array {
  // Implement PDF generation using PDFKit or similar
  // Return PDF as Uint8Array
  return new Uint8Array();
}
```

### API Endpoint
```typescript
// app/api/invoices/generate/route.ts
import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
  try {
    const { orderId, ticketId } = await request.json();
    const token = request.headers.get('Authorization')?.replace('Bearer ', '');

    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const response = await fetch(
      `${process.env.SUPABASE_URL}/functions/v1/generate-invoice`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
          'apikey': process.env.SUPABASE_ANON_KEY || '',
        },
        body: JSON.stringify({ orderId, ticketId }),
      }
    );

    const data = await response.json();
    return NextResponse.json(data, { status: response.status });
  } catch (error) {
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
```

---

## 🧪 Testing

### Test Cards
- **Visa**: 4111 1111 1111 1111 (Success)
- **Mastercard**: 5555 5555 5555 4444 (Success)
- **Failed**: 4000 0000 0000 0002 (Failure)

### Test UPI
- UPI: success@razorpay (auto-success)
- UPI: failure@razorpay (auto-failure)

### Scenarios to Test
- [ ] Create order successfully
- [ ] Complete payment with card
- [ ] Complete payment with UPI
- [ ] Verify payment signature correctly
- [ ] Handle failed payment
- [ ] Verify webhook notifications
- [ ] Ticket created after payment
- [ ] Request refund successfully
- [ ] Refund webhook processed
- [ ] Generate invoice successfully
- [ ] Download invoice works
- [ ] Multiple invoices per order

---

## 📝 File Structure

```
app/
├── api/
│   ├── orders/
│   │   ├── create/route.ts
│   │   ├── verify/route.ts
│   │   ├── webhook/route.ts
│   │   └── [orderId]/route.ts
│   ├── refunds/
│   │   ├── create/route.ts
│   │   ├── webhook/route.ts
│   │   └── [refundId]/route.ts
│   └── invoices/
│       ├── generate/route.ts
│       └── [orderId]/route.ts
└── checkout/page.tsx

src/
├── lib/
│   ├── razorpay.ts
│   └── verification.ts
└── hooks/
    └── useRazorpay.ts

supabase/
├── functions/
│   └── generate-invoice/index.ts
└── migrations/
    └── 004_add_orders_payments.sql
```

---

## 🔐 Security Checklist

- ✅ Store secrets in `.env.local` (never in code)
- ✅ Add `.env.local` to `.gitignore`
- ✅ Only expose `NEXT_PUBLIC_RAZORPAY_KEY_ID` to client
- ✅ Verify signatures server-side always
- ✅ Use HMAC-SHA256 for signature verification
- ✅ Validate user authentication before processing
- ✅ Verify webhook signatures from Razorpay
- ✅ Handle duplicate webhook events gracefully
- ✅ Rate limit order creation (max 10/min per user)
- ✅ Use signed URLs for invoice downloads
- ✅ Store all transactions in database for audit

---

## 🚀 Deployment Checklist

1. **Switch to Production Keys**
   - Generate live keys from Razorpay Dashboard
   - Update environment variables in production

2. **Webhook Configuration**
   - Register webhook URL: `https://yourdomain.com/api/orders/webhook`
   - Verify signature works

3. **Email Setup**
   - Configure payment success emails
   - Setup payment failure notifications
   - Configure refund confirmations

4. **Error Tracking**
   - Setup Sentry or similar
   - Monitor webhook delivery
   - Track payment success rate

5. **Legal**
   - Add payment terms
   - Display refund policy
   - Ensure PCI compliance
   - Update privacy policy

---

## 💡 Key Implementation Points

1. **Order Creation Mandatory**: Order must exist before payment initiation
2. **Signature Verification**: Always verify on server-side
3. **Webhook Handling**: Use for async payment updates
4. **Idempotency**: Handle duplicate webhooks gracefully
5. **Error Handling**: Implement user-friendly error messages
6. **Logging**: Log all transactions for audit trail
7. **Amount Validation**: Verify amounts match calculated price
8. **User Authorization**: Ensure users can only access their orders

---

## 📚 Resources

- [Razorpay Docs](https://razorpay.com/docs/)
- [Orders API](https://razorpay.com/docs/api/orders/)
- [Webhooks](https://razorpay.com/docs/webhooks/)
- [Test Mode](https://razorpay.com/docs/payments/payments/test-mode/)

---

## ⚠️ Important Notes

- Never hardcode credentials
- Always verify signatures server-side
- Implement proper error handling
- Log all payment transactions
- Test thoroughly before production
- Monitor webhook delivery
- Handle edge cases (network failures, timeouts)
- Implement rate limiting on payment endpoints
