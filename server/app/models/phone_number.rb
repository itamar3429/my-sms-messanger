class PhoneNumber
  def self.normalize(raw)
    phone = Phonelib.parse(raw)
    phone.e164 if phone.valid?
  end
end
