class TwilioSmsSender
  def initialize
    @client = Twilio::REST::Client.new(ENV.fetch("TWILIO_ACCOUNT_SID"), ENV.fetch("TWILIO_AUTH_TOKEN"))
    @from = ENV.fetch("TWILIO_FROM_NUMBER")
  end

  def send_sms(to:, body:)
    @client.messages.create(from: @from, to: to, body: body, **status_callback)
  rescue Twilio::REST::TwilioError => error
    Rails.logger.error("Twilio failed to send an SMS: #{error.message}")
    raise SmsDeliveryError
  end

  private

  def status_callback
    base_url = ENV["TWILIO_WEBHOOK_BASE_URL"]
    return {} if base_url.blank?

    { status_callback: "#{base_url}#{Rails.application.routes.url_helpers.twilio_message_status_path}" }
  end
end
