class User
  include Mongoid::Document
  include Mongoid::Timestamps

  devise :database_authenticatable, :registerable, :validatable

  has_many :messages

  field :email, type: String, default: ""
  field :encrypted_password, type: String, default: ""
  field :name, type: String

  index({ email: 1 }, unique: true)

  validates :name, presence: true

  def as_json(options = {})
    super({ except: [:encrypted_password] }.merge(options))
  end
end
