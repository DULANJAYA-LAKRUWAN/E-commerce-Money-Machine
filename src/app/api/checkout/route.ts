import { NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';
import { createAdminClient } from '@/utils/supabase/admin';
import Stripe from 'stripe';

let stripe: Stripe | null = null;
if (process.env.STRIPE_SECRET_KEY && !process.env.STRIPE_SECRET_KEY.includes('your-stripe-secret')) {
  stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
    apiVersion: '2023-10-16' as any,
  });
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { amount, credits } = await request.json();

    if (!amount || !credits) {
      return NextResponse.json({ error: 'Invalid package' }, { status: 400 });
    }

    const host = request.headers.get('host') || 'localhost:3000';
    const protocol = host.includes('localhost') ? 'http' : 'https';

    if (!stripe) {
      console.warn("⚠️ MOCK STRIPE CHECKOUT: No valid Stripe key provided. Simulating successful purchase.");
      
      // Simulate adding credits
      const admin = await createAdminClient();
      const { data: profile } = await admin.from('users').select('credit_balance').eq('id', user.id).maybeSingle();
      if (profile) {
        await admin.from('users').update({ credit_balance: (profile.credit_balance || 0) + credits }).eq('id', user.id);
      }

      return NextResponse.json({ url: `${protocol}://${host}/dashboard?success=true` });
    }

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: [
        {
          price_data: {
            currency: 'usd',
            product_data: {
              name: `${credits} ProductShot AI Credits`,
              description: 'Professional product shoot credits',
            },
            unit_amount: amount * 100, // Stripe expects cents
          },
          quantity: 1,
        },
      ],
      mode: 'payment',
      success_url: `${protocol}://${host}/dashboard?success=true`,
      cancel_url: `${protocol}://${host}/dashboard?canceled=true`,
      metadata: {
        userId: user.id,
        credits: credits.toString(),
      },
    });

    return NextResponse.json({ url: session.url });

  } catch (error: any) {
    console.error('Stripe Checkout Error:', error);
    return NextResponse.json({ error: 'Failed to create checkout session' }, { status: 500 });
  }
}
