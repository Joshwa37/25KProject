const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();
const Stripe = require('stripe');

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
const supabaseAdmin = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

async function testLocalFlow() {
  const campaignId = '46d4b401-15e3-4dcf-ae17-9e4ce4f207b4';
  const amountInSubunits = 2500;
  const numericAmount = 25;
  const anonymous = false;
  const donorName = 'Test Contributor';
  const donorEmail = 'testcontributor@example.com';
  const donorCountry = 'United States';
  const donorState = 'California';
  const donorCity = 'San Francisco';
  const supporterMessage = 'Best of luck with your film!';

  try {
    console.log('1. Checking campaign...');
    const { data: campaign, error: campaignErr } = await supabaseAdmin
      .from('campaigns')
      .select('*')
      .eq('id', campaignId)
      .maybeSingle();
    console.log('Campaign:', campaign?.title, 'Err:', campaignErr);

    console.log('2. Inserting pending transaction...');
    const receipt = `ARISHU-${campaignId.slice(0, 8).toUpperCase()}-${Date.now()}`;
    const { data: txn, error: insertErr } = await supabaseAdmin
      .from('payment_transactions')
      .insert({
        campaign_id: campaignId,
        creator_id: campaign.creator_id,
        donor_id: null,
        donor_name: donorName,
        donor_email: donorEmail,
        donor_country: donorCountry,
        donor_state: donorState,
        donor_city: donorCity,
        anonymous,
        supporter_message: supporterMessage,
        amount: numericAmount,
        platform_fee: 0,
        amount_to_creator: numericAmount,
        currency: 'USD',
        accounting_amount: numericAmount,
        accounting_currency: 'USD',
        exchange_rate: 1.0,
        payment_gateway: 'stripe',
        receipt,
        status: 'pending',
        verification_status: 'unverified',
        webhook_verified: false,
      })
      .select('id')
      .single();
    console.log('Txn:', txn, 'InsertErr:', insertErr);
    if (insertErr) throw insertErr;

    console.log('3. Creating Stripe Checkout Session...');
    const origin = 'https://25-k-project-19gl.vercel.app';
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: [
        {
          price_data: {
            currency: 'usd',
            product_data: {
              name: `Support Campaign: ${campaign.title}`,
              description: `Donation to "${campaign.title}" on Arishu Creators Hub`,
            },
            unit_amount: amountInSubunits,
          },
          quantity: 1,
        },
      ],
      mode: 'payment',
      customer_email: donorEmail,
      client_reference_id: txn.id,
      metadata: {
        type: 'donation',
        transactionId: txn.id,
        campaignId: campaign.id,
        creatorId: campaign.creator_id || '',
        donorName: anonymous ? 'Anonymous' : donorName.trim(),
        donorEmail: donorEmail?.trim() || '',
        donorCountry: donorCountry || '',
        donorState: donorState || '',
        donorCity: donorCity || '',
        anonymous: anonymous ? 'true' : 'false',
        supporterMessage: supporterMessage || '',
        amount: String(numericAmount),
        currency: 'USD',
        accountingAmount: String(numericAmount),
        accountingCurrency: 'USD',
        exchangeRate: '1.0',
        receipt,
      },
      success_url: `${origin}/campaigns/${campaignId}/fund?session_id={CHECKOUT_SESSION_ID}&status=success`,
      cancel_url: `${origin}/campaigns/${campaignId}/fund?status=cancelled`,
    });
    console.log('Stripe session created:', session.id, session.url);

    // Clean up test transaction
    await supabaseAdmin.from('payment_transactions').delete().eq('id', txn.id);
    console.log('Cleaned up test txn');

  } catch (err) {
    console.error('FAILED WITH ERROR:', err);
  }
}

testLocalFlow();
