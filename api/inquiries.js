module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({
      error: 'Method not allowed'
    });
  }

  const apiKey = process.env.RESEND_API_KEY;

  const body =
    req.body && typeof req.body === 'object' ? req.body : {};

  const formType = body.formType;
  const data =
    body.data && typeof body.data === 'object' ? body.data : {};

  // Ignore submissions caught by the hidden anti-spam field.
  if (String(data['bot-field'] || '').trim()) {
    return res.status(200).json({ success: true });
  }

  const clean = (value, max = 2000) =>
    typeof value === 'string'
      ? value.trim().slice(0, max)
      : '';

  let subject;
  let text;
  let replyTo;
  let enquiry;

  // COLLABORATION FORM
  if (formType === 'collab') {
    const name = clean(data.name, 120);
    const type = clean(data.type, 80);
    const title = clean(data.title, 180);
    const details = clean(data.details, 5000);

    if (
      !name ||
      !['Looking for', 'Offering'].includes(type) ||
      !title ||
      !details
    ) {
      return res.status(400).json({
        error: 'Please complete all collaboration form fields.'
      });
    }

    subject = `NXT Elite collaboration request: ${title}`;

    text = [
      'New collaboration request from the NXT Elite website',
      '',
      `Name / Discord: ${name}`,
      `Type: ${type}`,
      `Title: ${title}`,
      '',
      'Details:',
      details
    ].join('\n');
    enquiry = {
      enquiry_type: 'collab',
      name,
      title,
      details: [`Type: ${type}`, details].join('\n'),
    };

  // SPONSORSHIP FORM
  } else if (formType === 'sponsor') {
    const name = clean(data.name, 120);
    const brand = clean(data.brand, 180);
    const email = clean(data.email, 254);
    const interest = clean(data.interest, 120);
    const message = clean(data.message, 5000);

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (
      !name ||
      !brand ||
      !emailPattern.test(email) ||
      !interest ||
      !message
    ) {
      return res.status(400).json({
        error: 'Please complete all sponsorship fields with a valid email.'
      });
    }

    subject = `NXT Elite sponsorship enquiry: ${brand}`;
    replyTo = email;

    text = [
      'New sponsorship / partnership enquiry from the NXT Elite website',
      '',
      `Contact name: ${name}`,
      `Company / brand: ${brand}`,
      `Contact email: ${email}`,
      `Interest: ${interest}`,
      '',
      'Message:',
      message
    ].join('\n');
    enquiry = {
      enquiry_type: 'sponsor',
      name,
      email,
      brand,
      interest,
      details: message,
    };

  } else {
    return res.status(400).json({
      error: 'Unknown enquiry form.'
    });
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    return res.status(500).json({
      error: 'Enquiry storage is not configured. Add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.',
    });
  }

  try {
    const saveResponse = await fetch(`${supabaseUrl}/rest/v1/partnership_enquiries`, {
      method: 'POST',
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        'Content-Type': 'application/json',
        Prefer: 'return=representation',
      },
      body: JSON.stringify(enquiry),
    });
    if (!saveResponse.ok) {
      console.error('Partnership enquiry storage failed:', await saveResponse.text());
      return res.status(502).json({
        error: 'Could not save your enquiry. Please try again later.',
      });
    }

    const saved = await saveResponse.json();
    const record = Array.isArray(saved) ? saved[0] : saved;
    let notificationSent = false;
    let notificationId = null;
    if (apiKey) {
      const emailPayload = {
        from: process.env.RESEND_FROM || 'NXT Elite <onboarding@resend.dev>',
        to: [process.env.NXT_INQUIRY_EMAIL || 'info.nxtgg@gmail.com'],
        subject,
        text,
      };
      if (replyTo) emailPayload.reply_to = replyTo;

      try {
        const emailResponse = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(emailPayload),
        });
        const result = await emailResponse.json().catch(() => ({}));
        if (!emailResponse.ok) {
          console.error('Resend API error:', result);
        } else {
          notificationSent = true;
          notificationId = result.id || null;
        }
      } catch (error) {
        console.error('Resend notification request failed:', error);
      }
    }

    return res.status(201).json({
      success: true,
      id: record?.id || null,
      notification_sent: notificationSent,
      notification_id: notificationId,
      message: notificationSent
        ? 'Enquiry received.'
        : 'Enquiry received, but the email notification could not be sent.',
    });

  } catch (error) {
    console.error('Inquiry email function failed:', error);

    return res.status(500).json({
      error: 'Unable to send your enquiry right now.'
    });
  }
};
