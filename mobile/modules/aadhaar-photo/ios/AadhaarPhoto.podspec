Pod::Spec.new do |s|
  s.name = 'AadhaarPhoto'
  s.version = '1.0.0'
  s.summary = 'Aadhaar demo photo picker'
  s.author = 'SWABHIMAAN'
  s.license = 'Private'
  s.homepage = 'https://github.com/Jxck007/SWABHIMAAN'
  s.source = { :git => 'https://github.com/Jxck007/SWABHIMAAN.git' }
  s.platform = :ios, '15.1'
  s.swift_version = '5.9'
  s.static_framework = true
  s.source_files = '*.swift'
  s.dependency 'ExpoModulesCore'
end
