import twilio from 'twilio';

// Twilio STRICTLY requires the Account SID to start with "AC" and be 34 characters long.
// We use a properly formatted fake string here so the server doesn't crash in Simulation Mode.
const accountSid = process.env.TWILIO_ACCOUNT_SID || 'AC00000000000000000000000000000000';
const authToken = process.env.TWILIO_AUTH_TOKEN || '00000000000000000000000000000000';
const twilioNumber = process.env.TWILIO_PHONE_NUMBER || '+1234567890';

// Initialize the Twilio Client
const client = twilio(accountSid, authToken);

export const sendSMS = async (to: string, message: string) => {
    try {
        // If we are using the fake SID, run the Simulation instead of calling Twilio
        if (accountSid === 'AC00000000000000000000000000000000') {
            console.log(`\n📱 [SIMULATED SMS]`);
            console.log(`➡️ To: ${to}`);
            console.log(`✉️ Message: "${message}"\n`);
            return { simulated: true, to };
        }

        // The real Twilio API call (Will run when you add real keys to .env)
        const response = await client.messages.create({
            body: message,
            from: twilioNumber,
            to: to
        });
        
        console.log(`✅ [SMS Sent] ID: ${response.sid} | To: ${to}`);
        return response;
    } catch (error) {
        console.error("❌[SMS Delivery Error]:", error);
        throw error;
    }
};