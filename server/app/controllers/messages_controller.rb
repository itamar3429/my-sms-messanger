class MessagesController < ApplicationController
  before_action :authenticate_user!

  def index
    messages = current_user.messages.order_by(created_at: :desc)
    messages = messages.where(phone_number: PhoneNumber.normalize(params[:phone_number])) if params[:phone_number].present?
    render json: messages
  end

  def phone_numbers
    render json: current_user.messages.distinct(:phone_number)
  end

  def create
    message = current_user.messages.create(message_params)
    return render json: { errors: message.errors }, status: :unprocessable_content unless message.persisted?

    twilio_message = TwilioSmsSender.new.send_sms(to: message.phone_number, body: message.body)
    message.update!(status: "sent", twilio_sid: twilio_message.sid)
    render json: message, status: :created
  rescue Twilio::REST::TwilioError => error
    message.update!(status: "failed")
    render json: { error: error.message, message: message }, status: :bad_gateway
  end

  private

  def message_params
    params.expect(message: [ :phone_number, :body ])
  end
end
