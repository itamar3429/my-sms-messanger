class User
  include Mongoid::Document
  include Mongoid::Timestamps

  devise :database_authenticatable, :registerable, :validatable

  has_many :messages

  field :email, type: String, default: ""
  field :encrypted_password, type: String, default: ""
  field :name, type: String
  field :phone_number, type: String

  index({ email: 1 }, unique: true)

  validates :name, presence: true
  validates :phone_number, presence: { message: "is invalid" }, if: -> { @phone_number_assigned }

  before_validation :assign_configured_phone_number, on: :create

  def phone_number=(raw)
    if raw.blank?
      @phone_number_assigned = false
      super(nil)
    else
      @phone_number_assigned = true
      super(PhoneNumber.normalize(raw))
    end
  end

  def as_json(options = {})
    super({ except: [ :encrypted_password ] }.merge(options))
  end

  private

  def assign_configured_phone_number
    self.phone_number = ENV["TWILIO_FROM_NUMBER"] unless @phone_number_assigned
  end
end
