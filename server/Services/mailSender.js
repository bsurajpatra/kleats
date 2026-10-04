const MAIL=process.env.NODE_MAIL;
const PASSWORD=process.env.NODE_PASSWORD;
const HOST=process.env.NODE_HOST || 'smtp.gmail.com';
const PORT=Number(process.env.NODE_PORT) || 587;

const nodemailer=require("nodemailer");

const transporter=nodemailer.createTransport({
  host: HOST,
  port: PORT,
  secure: PORT === 465,
  auth: {
    user: MAIL,
    pass: PASSWORD
  },
  tls: {
    rejectUnauthorized: false
  }
});

async function sendMailForRegister(data) {
  try{
    const {email,otp} =data;

    const mailOptions={
      from:{
        name:'KL Eats',
        address:MAIL
      },
      to:email,
      subject:'Email Verification - KL Eats',
      html:`
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 500px; margin: 0 auto; padding: 24px; background-color: #FFFFFF; border-radius: 12px; border: 1px solid #E2E8F0;">
        <div style="text-align: center; margin-bottom: 20px;">
          <span style="background-color: #DC2626; color: #FFFFFF; font-weight: 800; font-size: 18px; padding: 6px 14px; border-radius: 8px;">KL Eats</span>
        </div>
        <h3 style="color: #0F172A; margin: 0 0 12px; font-size: 18px;">Email Verification</h3>
        <p style="color: #475569; font-size: 14px; line-height: 1.5;">Welcome to KL Eats! Use the OTP below to complete your registration:</p>
        <div style="background-color: #FEF2F2; border: 1px dashed #FECACA; border-radius: 8px; padding: 16px; text-align: center; margin: 20px 0;">
          <span style="font-size: 26px; font-weight: 800; letter-spacing: 4px; color: #DC2626; font-family: monospace;">${otp}</span>
        </div>
        <p style="color: #94A3B8; font-size: 12px; margin: 0;">This OTP is valid for 10 minutes. If you did not request this, please ignore this email.</p>
      </div>
      `,
    };

    const status=await transporter.sendMail(mailOptions);
    return status?1:0;
  }catch(err){
    console.log("Failed to send otp mail: "+err);
    return 0;
  }
}

async function sendMailForReset(data) {
  try{
    const {email,otp}=data;

    const mailOptions={
      from:{
        name:'KL Eats',
        address:MAIL
      },
      to:email,
      subject:'Reset Password OTP - KL Eats',
      html:`
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 500px; margin: 0 auto; padding: 24px; background-color: #FFFFFF; border-radius: 12px; border: 1px solid #E2E8F0;">
        <div style="text-align: center; margin-bottom: 20px;">
          <span style="background-color: #DC2626; color: #FFFFFF; font-weight: 800; font-size: 18px; padding: 6px 14px; border-radius: 8px;">KL Eats</span>
        </div>
        <h3 style="color: #0F172A; margin: 0 0 12px; font-size: 18px;">Reset Your Password</h3>
        <p style="color: #475569; font-size: 14px; line-height: 1.5;">We received a request to reset your password. Use the verification code below:</p>
        <div style="background-color: #FEF2F2; border: 1px dashed #FECACA; border-radius: 8px; padding: 16px; text-align: center; margin: 20px 0;">
          <span style="font-size: 26px; font-weight: 800; letter-spacing: 4px; color: #DC2626; font-family: monospace;">${otp}</span>
        </div>
        <p style="color: #94A3B8; font-size: 12px; margin: 0;">This code is valid for 10 minutes. If you did not request a password reset, your account is secure.</p>
      </div>
      `,
    };

    const status=await transporter.sendMail(mailOptions);
    return status?1:0;

  }catch(err){
    console.log("Failed to send otp mail: "+err);
    return 0;
  }
}

module.exports={
  sendMailForRegister,
  sendMailForReset
}