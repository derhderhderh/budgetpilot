# BudgetPilot Setup Guide

This guide will walk you through setting up BudgetPilot for deployment on Vercel.

## Required Integrations

BudgetPilot requires the following services:

### 1. Firebase Setup

1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Create a new project or select an existing one
3. Enable **Firestore Database**:
   - Go to Firestore Database
   - Click "Create database"
   - Start in production mode (we'll set up security rules later)
   - Choose a location close to your users
4. Enable **Authentication**:
   - Go to Authentication
   - Click "Get started"
   - Enable "Email/Password" sign-in method
5. Get your Firebase configuration:
   - Go to Project Settings (gear icon)
   - Scroll down to "Your apps"
   - Click "Web" icon (</>)
   - Copy the configuration values

### 2. Teller.io Setup

1. Go to [Teller.io](https://teller.io/)
2. Sign up for a free account
3. Create a new application in the dashboard
4. Get your credentials:
   - Application ID
   - API Key (use test mode for development)
5. Teller provides a generous free tier with no credit card required
6. Test with their sandbox environment before going live

**Why Teller?**
- Free tier with generous limits
- No credit card required to start
- Simple API with excellent documentation
- Real-time transaction updates
- Supports major US banks

### 3. Google Gemini API Setup

1. Go to [Google AI Studio](https://makersuite.google.com/app/apikey)
2. Sign in with your Google account
3. Click "Get API Key"
4. Create a new API key
5. Copy the API key

### 4. Stripe Setup

1. Go to [Stripe Dashboard](https://dashboard.stripe.com/)
2. Sign up for a free account
3. Create a **Product** for Premium subscription:
   - Go to Products
   - Click "Add product"
   - Name: "BudgetPilot Premium"
   - Pricing: $9.99/month recurring
   - Copy the Price ID (starts with `price_`)
4. Get your API keys:
   - Go to Developers > API keys
   - Copy "Publishable key" and "Secret key"
5. Set up webhook endpoint:
   - Go to Developers > Webhooks
   - Click "Add endpoint"
   - Endpoint URL: `https://your-domain.vercel.app/api/stripe/webhook`
   - Select events: `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`
   - Copy the webhook signing secret

## Environment Variables

Add these environment variables to your Vercel project:

### Firebase (Client-side - prefix with NEXT_PUBLIC_)
\`\`\`
NEXT_PUBLIC_FIREBASE_API_KEY=your_api_key_here
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your_project_id.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=your_project_id
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=your_project_id.appspot.com
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
NEXT_PUBLIC_FIREBASE_APP_ID=your_app_id
\`\`\`

### Teller.io (Server-side)
\`\`\`
TELLER_APPLICATION_ID=your_application_id
TELLER_API_KEY=your_api_key
TELLER_ENV=sandbox
\`\`\`

### Google Gemini API (Server-side)
\`\`\`
GOOGLE_GEMINI_API_KEY=your_gemini_api_key
\`\`\`

### Stripe (Server-side)
\`\`\`
STRIPE_SECRET_KEY=sk_test_your_secret_key
STRIPE_PUBLISHABLE_KEY=pk_test_your_publishable_key
STRIPE_PREMIUM_PRICE_ID=price_your_price_id
STRIPE_WEBHOOK_SECRET=whsec_your_webhook_secret
\`\`\`

### Stripe (Client-side)
\`\`\`
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_your_publishable_key
\`\`\`

## Firestore Database Structure

The app uses the following Firestore collections:

### Collections:
- `users` - User profiles
- `tellerAccounts` - Connected bank account information
- `transactions` - All financial transactions
- `budgets` - User-created and AI-generated budgets
- `subscriptions` - User subscription status and usage tracking (Stripe)
- `summaries` - Weekly/monthly financial summaries

### Security Rules (to be set in Firebase Console):

\`\`\`javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Users can only read/write their own data
    match /users/{userId} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
    
    match /tellerAccounts/{accountId} {
      allow read, write: if request.auth != null && 
        resource.data.userId == request.auth.uid;
    }
    
    match /transactions/{transactionId} {
      allow read, write: if request.auth != null && 
        resource.data.userId == request.auth.uid;
    }
    
    match /budgets/{budgetId} {
      allow read, write: if request.auth != null && 
        resource.data.userId == request.auth.uid;
    }
    
    match /subscriptions/{userId} {
      allow read: if request.auth != null && request.auth.uid == userId;
      allow write: if false; // Only server can write via Stripe webhooks
    }
    
    match /summaries/{summaryId} {
      allow read, write: if request.auth != null && 
        resource.data.userId == request.auth.uid;
    }
  }
}
\`\`\`

## Deployment to Vercel

1. Download the project as a ZIP file
2. Extract and push to your GitHub repository
3. Connect your repository to Vercel
4. Add all environment variables in Vercel project settings
5. Deploy!
6. **After deployment**, update your Stripe webhook endpoint URL with your Vercel domain

## Local Development

1. Clone the repository
2. Install dependencies: `npm install`
3. Create a `.env.local` file with all environment variables
4. Run the development server: `npm run dev`
5. Open [http://localhost:3000](http://localhost:3000)
6. For Stripe webhooks locally, use [Stripe CLI](https://stripe.com/docs/stripe-cli):
   \`\`\`bash
   stripe listen --forward-to localhost:3000/api/stripe/webhook
   \`\`\`

## Testing with Teller Sandbox

Teller provides a sandbox environment for testing:
1. Use sandbox credentials from your Teller dashboard
2. Test bank connections with demo accounts
3. Verify transaction syncing works correctly
4. Check that all data flows to Firestore properly

## Testing Stripe Payments

Use these test card numbers:
- Success: `4242 4242 4242 4242`
- Decline: `4000 0000 0000 0002`
- Use any future expiry date and any 3-digit CVC

## Subscription Tiers

### Free Tier
- 50 AI categorizations per month
- Up to 3 budgets
- 1 subscription detection per month
- 2 AI insights per month

### Premium Tier ($9.99/month)
- Unlimited AI categorizations
- Unlimited budgets
- Unlimited subscription detection
- Unlimited AI insights
- Priority support
- Export transaction data

## Next Steps

After deployment:
1. Test authentication flow
2. Connect a test bank account using Teller Sandbox
3. Verify transactions are being fetched and categorized
4. Test Stripe payment flow with test cards
5. Check that AI features are working with Gemini API
6. Monitor Firebase and Stripe usage

## Support

For issues or questions, check:
- [Firebase Documentation](https://firebase.google.com/docs)
- [Teller.io Documentation](https://teller.io/docs)
- [Gemini API Documentation](https://ai.google.dev/docs)
- [Stripe Documentation](https://stripe.com/docs)
