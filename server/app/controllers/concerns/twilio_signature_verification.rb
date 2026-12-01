module TwilioSignatureVerification
  extend ActiveSupport::Concern

  included do
    before_action :verify_twilio_signature
  end

  private

  def verify_twilio_signature
    validator = Twilio::Security::RequestValidator.new(ENV.fetch("TWILIO_AUTH_TOKEN"))
    head :forbidden unless validator.validate(twilio_webhook_url, request.request_parameters, request.headers["X-Twilio-Signature"].to_s)
  end

  def twilio_webhook_url
    base_url = ENV["TWILIO_WEBHOOK_BASE_URL"]
    base_url.present? ? "#{base_url}#{request.fullpath}" : request.original_url
  end
end
