class TwilioWebhooksController < ApplicationController
  include TwilioSignatureVerification

  def message_status
    message = Message.where(twilio_sid: params[:MessageSid]).first
    if message && params[:MessageStatus] == "delivered"
      message.update!(status: "delivered")
      message.broadcast("message_update")
    end
    head :no_content
  end

  def incoming_message
    to = PhoneNumber.normalize(params[:To])
    recipients = to ? User.where(phone_number: to) : User.none
    recipients.each do |user|
      user.messages.create!(phone_number: params[:From], body: params[:Body], status: "received", twilio_sid: params[:MessageSid]).broadcast("new_message")
    end
    render xml: Twilio::TwiML::MessagingResponse.new.to_s, content_type: "text/xml"
  end
end
